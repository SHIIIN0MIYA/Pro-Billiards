package com.probilliards.pool;

import android.content.Context;
import android.net.wifi.WifiManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.Enumeration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import android.util.Base64;
import org.json.JSONObject;

/**
 * Pure-Java RFC 6455 WebSocket LAN Server + UDP Broadcast Room Discovery Capacitor Plugin.
 * Enables zero-internet Android Wi-Fi & Mobile Hotspot multiplayer with zero external dependencies.
 */
@CapacitorPlugin(name = "LanMultiplayer")
public class LanMultiplayerPlugin extends Plugin {
    private static final int DISCOVERY_PORT = 41234;
    private static final String WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

    private final ExecutorService executor = Executors.newCachedThreadPool();
    private volatile ServerSocket wsServerSocket;
    private volatile int scanGeneration;

    private String hostRoomName = "Pro 3D Billiards";
    private String hostNick = "房主";
    private String roomCode = "0000";
    private int wsPort = 8765;
    private volatile String pin="", rule="";
    private volatile int capacity=6, occupied=1;
    private volatile boolean party=false, watch=true, bets=true, live=false;
    private final Map<String,String> tickets = new ConcurrentHashMap<>();
    private final java.util.Set<String> seated = ConcurrentHashMap.newKeySet();

    private final List<WsClientSession> clients = new CopyOnWriteArrayList<>();
    private final Map<String, JSObject> discoveredRooms = new ConcurrentHashMap<>();
    private volatile DatagramSocket discoveryListenSocket;
    private WifiManager.MulticastLock multicastLock;

    @PluginMethod
    public void getLocalInfo(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("ip", detectLocalIpv4());
        call.resolve(ret);
    }

    @PluginMethod
    public void startHost(PluginCall call) {
        stopHostInternal();

        JSONObject options=call.getObject("options",new JSObject());
        pin=call.getString("pin","");
        party=options.optJSONObject("party")!=null;
        watch=options.optBoolean("watch",true);
        capacity=watch?Math.max(2,Math.min(10,options.optInt("limit",6))):2;
        bets=watch && options.optBoolean("bets",true);
        occupied=1; live=false; rule="";
        tickets.clear(); seated.clear();
        hostNick = call.getString("hostName", "房主");
        hostRoomName = call.getString("roomName", hostNick + " 的球桌");
        wsPort = call.getInt("port", 8765);
        roomCode = call.getString("roomCode", String.valueOf(1000 + (int) (Math.random() * 9000)));

        try {
            wsServerSocket = new ServerSocket();
            wsServerSocket.setReuseAddress(true);
            wsServerSocket.bind(new InetSocketAddress(wsPort));
        } catch (IOException e) {
            // Fallback to OS-assigned free port
            try {
                wsServerSocket = new ServerSocket(0);
                wsPort = wsServerSocket.getLocalPort();
            } catch (IOException ex) {
                call.reject("无法启动本地联机服务: " + ex.getMessage());
                return;
            }
        }

        // Each worker owns one server. A quick re-create must not revive the old workers.
        final ServerSocket server = wsServerSocket;
        executor.execute(() -> {
            while (server == wsServerSocket && !server.isClosed()) {
                try {
                    Socket sock = server.accept();
                    sock.setTcpNoDelay(true);
                    executor.execute(() -> handleClientSocket(sock, server));
                } catch (IOException ignored) {
                    if (server.isClosed()) break;
                }
            }
        });

        // Broadcast room beacon over LAN UDP (works on Wi-Fi routers AND mobile hotspots!)
        executor.execute(() -> {
            DatagramSocket bcastSocket = null;
            try {
                bcastSocket = new DatagramSocket();
                bcastSocket.setBroadcast(true);
                while (server == wsServerSocket && !server.isClosed()) {
                    try {
                        String ip = detectLocalIpv4();
                        if (server == wsServerSocket && !clients.isEmpty() && ip != null && !ip.isEmpty()) {
                            JSONObject beacon = new JSONObject();
                            beacon.put("app", "pro-3d-billiards");
                            beacon.put("hostName", hostNick);
                            beacon.put("roomName", hostRoomName);
                            beacon.put("roomCode", roomCode);
                            beacon.put("ip", ip);
                            beacon.put("port", wsPort);
                            beacon.put("players", occupied);
                            beacon.put("limit",capacity);
                            beacon.put("locked",!pin.isEmpty());
                            beacon.put("watch",watch);
                            beacon.put("bets",bets);
                            beacon.put("live",live);
                            beacon.put("rule",rule);
                            byte[] data = beacon.toString().getBytes(StandardCharsets.UTF_8);

                            // Broadcast to 255.255.255.255
                            sendUdpPacket(bcastSocket, data, "255.255.255.255");
                            // Also send to subnet broadcast (e.g. 192.168.43.255 on Android hotspots!)
                            String[] parts = ip.split("\\.");
                            if (parts.length == 4) {
                                sendUdpPacket(bcastSocket, data, parts[0] + "." + parts[1] + "." + parts[2] + ".255");
                            }
                        }
                    } catch (Exception ignored) {}
                    Thread.sleep(1100);
                }
            } catch (Exception ignored) {
            } finally {
                if (bcastSocket != null) bcastSocket.close();
            }
        });

        JSObject ret = new JSObject();
        ret.put("ip", detectLocalIpv4());
        ret.put("port", wsPort);
        ret.put("roomCode", roomCode);
        ret.put("roomName", hostRoomName);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopHost(PluginCall call) {
        stopHostInternal();
        call.resolve();
    }

    @PluginMethod
    public void startDiscovery(PluginCall call) {
        stopDiscoveryInternal();
        discoveredRooms.clear();
        emitRoomsUpdate();
        final int scan = scanGeneration;

        try {
            WifiManager wm = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null) {
                multicastLock = wm.createMulticastLock("billiards_lan_scan");
                multicastLock.setReferenceCounted(false);
                multicastLock.acquire();
            }
        } catch (Exception ignored) {}

        executor.execute(() -> {
            try (DatagramSocket listener = new DatagramSocket(null)) {
                listener.setReuseAddress(true);
                listener.setBroadcast(true);
                listener.bind(new InetSocketAddress(DISCOVERY_PORT));
                listener.setSoTimeout(750);
                synchronized (this) {
                    if (scan != scanGeneration) return;
                    discoveryListenSocket = listener;
                }

                byte[] buf = new byte[2048];
                while (scan == scanGeneration && !listener.isClosed()) {
                    try {
                        DatagramPacket pkt = new DatagramPacket(buf, buf.length);
                        listener.receive(pkt);
                        if (scan != scanGeneration) return;
                        pruneStaleRooms();
                        String jsonStr = new String(pkt.getData(), 0, pkt.getLength(), StandardCharsets.UTF_8);
                        JSONObject obj = new JSONObject(jsonStr);
                        if (!"pro-3d-billiards".equals(obj.optString("app"))) continue;

                        String ip = obj.optString("ip", pkt.getAddress().getHostAddress());
                        int port = obj.optInt("port", 8765);
                        String key = ip + ":" + port;

                        JSObject room = new JSObject();
                        room.put("id", key);
                        room.put("ip", ip);
                        room.put("port", port);
                        room.put("hostName", obj.optString("hostName", "房主"));
                        room.put("roomName", obj.optString("roomName", "台球房间"));
                        room.put("roomCode", obj.optString("roomCode", ""));
                        room.put("players", obj.optInt("players", 1));
                        for(String attr:new String[]{"limit","locked","watch","bets","live","rule"})
                            if(obj.has(attr)) room.put(attr,obj.get(attr));
                        room.put("lastSeen", System.currentTimeMillis());

                        synchronized (this) {
                            if (scan != scanGeneration) return;
                            if (obj.optBoolean("closed")) {
                                JSObject previous = discoveredRooms.get(key);
                                if (previous == null || !previous.optString("roomCode").equals(obj.optString("roomCode"))) continue;
                                discoveredRooms.remove(key);
                            } else {
                                discoveredRooms.put(key, room);
                            }
                            emitRoomsUpdate();
                        }
                    } catch (java.net.SocketTimeoutException timeout) {
                        pruneStaleRooms();
                    } catch (Exception ignored) {}
                }
            } catch (Exception ignored) {
            }
        });

        call.resolve();
    }

    @PluginMethod
    public void stopDiscovery(PluginCall call) {
        stopDiscoveryInternal();
        call.resolve();
    }

    private void pruneStaleRooms() {
        long now = System.currentTimeMillis();
        boolean changed = false;
        for (Map.Entry<String, JSObject> e : discoveredRooms.entrySet()) {
            long seen = e.getValue().optLong("lastSeen", 0);
            if (now - seen > 3500) {
                discoveredRooms.remove(e.getKey());
                changed = true;
            }
        }
        if (changed) emitRoomsUpdate();
    }

    private void emitRoomsUpdate() {
        JSArray arr = new JSArray();
        for (JSObject room : discoveredRooms.values()) {
            arr.put(room);
        }
        JSObject payload = new JSObject();
        payload.put("rooms", arr);
        notifyListeners("roomsUpdated", payload);
    }

    private void sendUdpPacket(DatagramSocket socket, byte[] data, String host) {
        try {
            InetAddress addr = InetAddress.getByName(host);
            DatagramPacket packet = new DatagramPacket(data, data.length, addr, DISCOVERY_PORT);
            socket.send(packet);
        } catch (Exception ignored) {}
    }

    private synchronized void stopHostInternal() {
        ServerSocket server = wsServerSocket;
        wsServerSocket = null;
        if (server == null) return;
        try { server.close(); } catch (IOException ignored) {}
        final String code = roomCode;
        final int port = wsPort;
        executor.execute(() -> {
            try (DatagramSocket socket = new DatagramSocket()) {
                socket.setBroadcast(true);
                String ip = detectLocalIpv4();
                JSONObject closed = new JSONObject().put("app", "pro-3d-billiards")
                    .put("closed", true).put("ip", ip).put("port", port).put("roomCode", code);
                byte[] data = closed.toString().getBytes(StandardCharsets.UTF_8);
                sendUdpPacket(socket, data, "255.255.255.255");
                sendUdpPacket(socket, data, ip.substring(0, ip.lastIndexOf('.') + 1) + "255");
            } catch (Exception ignored) {}
        });

        for (WsClientSession c : clients) {
            c.sendText("{\"type\":\"room-closed\"}");
            c.close();
        }
        clients.clear();
    }

    private synchronized void stopDiscoveryInternal() {
        scanGeneration++;
        if (discoveryListenSocket != null) {
            discoveryListenSocket.close();
            discoveryListenSocket = null;
        }
        if (multicastLock != null && multicastLock.isHeld()) {
            try {
                multicastLock.release();
            } catch (Exception ignored) {}
            multicastLock = null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        stopHostInternal();
        stopDiscoveryInternal();
        executor.shutdownNow();
        super.handleOnDestroy();
    }

    private void handleClientSocket(Socket socket, ServerSocket server) {
        WsClientSession session = null;
        try {
            BufferedInputStream in = new BufferedInputStream(socket.getInputStream());
            OutputStream out = socket.getOutputStream();

            // 1. Read HTTP Upgrade request headers
            StringBuilder headerBuf = new StringBuilder();
            int prev = -1;
            int b;
            while ((b = in.read()) != -1) {
                headerBuf.append((char) b);
                if (b == '\n' && headerBuf.toString().endsWith("\r\n\r\n")) {
                    break;
                }
                if (headerBuf.length() > 8192) return;
                prev = b;
            }
            String req = headerBuf.toString();
            Matcher m = Pattern.compile("Sec-WebSocket-Key:\\s*(.+)\\r\\n", Pattern.CASE_INSENSITIVE).matcher(req);
            if (!m.find()) {
                socket.close();
                return;
            }
            String key = m.group(1).trim();
            MessageDigest sha1 = MessageDigest.getInstance("SHA-1");
            byte[] digest = sha1.digest((key + WS_GUID).getBytes(StandardCharsets.UTF_8));
            String accept = Base64.encodeToString(digest, Base64.NO_WRAP);

            String response = "HTTP/1.1 101 Switching Protocols\r\n"
                    + "Upgrade: websocket\r\n"
                    + "Connection: Upgrade\r\n"
                    + "Sec-WebSocket-Accept: " + accept + "\r\n\r\n";
            out.write(response.getBytes(StandardCharsets.UTF_8));
            out.flush();

            session = new WsClientSession(socket, out);
            // Admission happens before subscribing the socket to the match stream.
            socket.setSoTimeout(6500);
            while (server == wsServerSocket && !socket.isClosed()) {
                String msg = readWsTextFrame(in, out);
                if (msg == null || server != wsServerSocket) break;
                final boolean admitting = session.clientId == null;
                if (admitting) {
                    JSONObject hello=new JSONObject(msg);
                    String kind=hello.optString("type"), id=hello.optString("clientId","");
                    if(id.isEmpty()||(!kind.equals("hello")&&!kind.equals("reconnect-request")))return;
                    String requested=hello.optString("roomCode","");
                    String ticket=hello.optString("ticket","");
                    synchronized(this){
                        if(server!=wsServerSocket)return;
                        boolean host=socket.getInetAddress().isLoopbackAddress() && hello.optBoolean("isHost") && clients.isEmpty();
                        String reason=null;
                        if(!requested.isEmpty() && !requested.equals(roomCode))reason="房间已解散";
                        else if(!host && !pin.equals(hello.optString("pin","")))reason="房间口令错误";
                        else if(!host && party && hello.optInt("partyVersion",0)!=1)reason="疯狂球房需要更新至 v1.9.0";
                        else if(!host && (!hello.optBoolean("honors")||ticket.isEmpty()))reason="请更新至 v1.7.0";
                        else if(!host && tickets.containsKey(id) && !ticket.equals(tickets.get(id)))reason="席位身份不符";
                        else if(!host && !seated.contains(id) && (seated.size()>=capacity || (live&&!watch)))reason="房间已满或不允许观战";
                        if(reason!=null){
                            session.sendText("{\"type\":\"room-denied\",\"reason\":"+JSONObject.quote(reason)+"}");
                            return;
                        }
                        session.roomHost=host; session.clientId=id;
                        socket.setSoTimeout(host?0:9000);
                        tickets.put(id,ticket);
                        seated.add(id); occupied=seated.size();
                        clients.add(session);
                        for(WsClientSession old:clients)if(old!=session&&id.equals(old.clientId))old.close();
                    }
                    hello.remove("pin");hello.remove("ticket");msg=hello.toString();
                } else if(session.roomHost && msg.startsWith("{\"type\":\"room-roster\"")){
                    JSONObject roster=new JSONObject(msg);
                    org.json.JSONArray members=roster.getJSONArray("members");
                    synchronized(this){
                        if(server!=wsServerSocket)return;
                        seated.clear();
                        for(int i=0;i<members.length();i++)seated.add(members.getJSONObject(i).getString("clientId"));
                        for(WsClientSession c:clients)if(c.clientId!=null&&!c.leaving)seated.add(c.clientId);
                        occupied=seated.size();
                    }
                    String v=roster.optString("ruleVariant");
                    rule=v.equals("snooker")?"斯诺克":v.equals("9ball")?"9 球":"8 球";
                    live=roster.optBoolean("matchStarted");
                }
                // Bind votes to the sender and keep match transitions host-only.
                // Keep the two high-frequency motion packets off the JSON allocation path.
                if (!admitting && !session.roomHost && !msg.startsWith("{\"type\":\"aim\",")
                        && !msg.startsWith("{\"type\":\"spectator-pose\",")) {
                    try {
                        JSONObject packet = new JSONObject(msg);
                        String type = packet.optString("type");
                        if(type.equals("leave-room"))session.leaving=true;
                        if(type.equals("party") || (party && (type.equals("strike")||type.equals("state-sync")))) continue;
                        if(type.equals("party-action") || type.equals("fan") || type.startsWith("spectator-judge") || type.equals("leave-room") || type.equals("select-role")){
                            packet.put("clientId",session.clientId);
                            msg=packet.toString();
                        } else if(type.equals("hello") || type.equals("reconnect-request") || type.equals("room-denied") || type.equals("honor-final") || type.equals("support-counts"))continue;
                        else if (type.startsWith("table-")) {
                            if (!type.equals("table-request") || session.clientId == null) continue;
                            packet.put("clientId", session.clientId);
                            msg = packet.toString();
                        } else if (type.equals("start-match") || type.equals("room-roster")
                                || type.equals("bet-open") || type.equals("midgame-sync")
                                || type.equals("rematch") || type.equals("next-rack")) continue;
                    } catch (Exception malformed) { continue; }
                }
                for (WsClientSession peer : clients) {
                    if (peer != session) {
                        peer.sendText(msg);
                    }
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (session != null) {
                clients.remove(session);
                session.close();
                // Do NOT broadcast peer-left if the same clientId already reconnected on a fresh socket!
                boolean hasNewerSession = false;
                if (session.clientId != null) {
                    for (WsClientSession peer : clients) {
                        if (session.clientId.equals(peer.clientId)) {
                            hasNewerSession = true;
                            break;
                        }
                    }
                }
                if (server == wsServerSocket && session.clientId != null && !hasNewerSession) {
                    String leftJson = "{\"type\":\"peer-left\",\"clientId\":" + JSONObject.quote(session.clientId) + "}";
                    for (WsClientSession peer : clients) {
                        peer.sendText(leftJson);
                    }
                }
            } else {
                try {
                    socket.close();
                } catch (IOException ignored) {}
            }
        }
    }

    private String readWsTextFrame(InputStream in, OutputStream out) throws IOException {
        while (true) {
            int b1 = in.read();
            if (b1 == -1) return null;
            int b2 = in.read();
            if (b2 == -1) return null;

            int opcode = b1 & 0x0F;
            boolean masked = (b2 & 0x80) != 0;
            long payloadLen = b2 & 0x7F;
            if (payloadLen == 126) {
                int hi = in.read();
                int lo = in.read();
                if (hi == -1 || lo == -1) return null;
                payloadLen = ((hi & 0xFF) << 8) | (lo & 0xFF);
            } else if (payloadLen == 127) {
                payloadLen = 0;
                for (int i = 0; i < 8; i++) {
                    int v = in.read();
                    if (v == -1) return null;
                    payloadLen = (payloadLen << 8) | (v & 0xFF);
                }
            }

            if (payloadLen > 1024 * 512) return null;

            byte[] mask = new byte[4];
            if (masked) {
                if (!readFully(in, mask, 4)) return null;
            }

            byte[] payload = new byte[(int) payloadLen];
            if (payloadLen > 0 && !readFully(in, payload, (int) payloadLen)) return null;

            if (masked) {
                for (int i = 0; i < payload.length; i++) {
                    payload[i] = (byte) (payload[i] ^ mask[i % 4]);
                }
            }

            if (opcode == 0x8) {
                // Close frame
                return null;
            } else if (opcode == 0x9) {
                // Ping -> reply Pong
                writeWsFrame(out, 0xA, payload);
                continue;
            } else if (opcode == 0xA) {
                // Pong -> ignore
                continue;
            } else if (opcode == 0x1) {
                return new String(payload, StandardCharsets.UTF_8);
            }
        }
    }

    private boolean readFully(InputStream in, byte[] dst, int len) throws IOException {
        int off = 0;
        while (off < len) {
            int n = in.read(dst, off, len - off);
            if (n < 0) return false;
            off += n;
        }
        return true;
    }

    private static synchronized void writeWsFrame(OutputStream out, int opcode, byte[] payload) throws IOException {
        ByteArrayOutputStream frame = new ByteArrayOutputStream(payload.length + 10);
        frame.write(0x80 | (opcode & 0x0F));
        int len = payload.length;
        if (len <= 125) {
            frame.write(len);
        } else if (len <= 65535) {
            frame.write(126);
            frame.write((len >> 8) & 0xFF);
            frame.write(len & 0xFF);
        } else {
            frame.write(127);
            for (int i = 7; i >= 0; i--) {
                frame.write((int) ((long) len >> (8 * i)) & 0xFF);
            }
        }
        frame.write(payload);
        out.write(frame.toByteArray());
        out.flush();
    }

    private static class WsClientSession {
        volatile boolean leaving;
        private final Socket socket;
        private final OutputStream out;
        volatile String clientId = null;
        boolean roomHost = false;

        WsClientSession(Socket socket, OutputStream out) {
            this.socket = socket;
            this.out = out;
        }

        synchronized void sendText(String text) {
            try {
                writeWsFrame(out, 0x1, text.getBytes(StandardCharsets.UTF_8));
            } catch (IOException ignored) {}
        }

        void close() {
            try {
                socket.close();
            } catch (IOException ignored) {}
        }
    }

    private String detectLocalIpv4() {
        String fallback = "127.0.0.1";
        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            for (NetworkInterface iface : Collections.list(ifaces)) {
                if (!iface.isUp() || iface.isLoopback() || iface.isVirtual()) continue;
                String name = iface.getName().toLowerCase();
                for (InetAddress addr : Collections.list(iface.getInetAddresses())) {
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress()) {
                        String ip = addr.getHostAddress();
                        if (ip == null) continue;
                        // Prefer Wi-Fi (wlan) or Mobile Hotspot (ap/swlan) private IPv4
                        if (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan")) {
                            return ip;
                        }
                        if (ip.startsWith("192.168.") || ip.startsWith("10.") || ip.startsWith("172.")) {
                            fallback = ip;
                        }
                    }
                }
            }
        } catch (Exception ignored) {}
        return fallback;
    }
}
