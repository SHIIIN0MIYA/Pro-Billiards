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
    private ServerSocket wsServerSocket;
    private volatile boolean serverRunning = false;
    private volatile boolean broadcasting = false;
    private volatile boolean scanning = false;

    private String hostRoomName = "Pro 3D Billiards";
    private String hostNick = "房主";
    private String roomCode = "0000";
    private int wsPort = 8765;

    private final List<WsClientSession> clients = new CopyOnWriteArrayList<>();
    private final Map<String, JSObject> discoveredRooms = new ConcurrentHashMap<>();
    private DatagramSocket discoveryListenSocket;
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

        hostNick = call.getString("hostName", "房主");
        hostRoomName = call.getString("roomName", hostNick + " 的球桌");
        wsPort = call.getInt("port", 8765);
        roomCode = call.getString("roomCode", String.valueOf(1000 + (int) (Math.random() * 9000)));

        try {
            wsServerSocket = new ServerSocket();
            wsServerSocket.setReuseAddress(true);
            wsServerSocket.bind(new InetSocketAddress(wsPort));
            serverRunning = true;
            broadcasting = true;
        } catch (IOException e) {
            // Fallback to OS-assigned free port
            try {
                wsServerSocket = new ServerSocket(0);
                wsPort = wsServerSocket.getLocalPort();
                serverRunning = true;
                broadcasting = true;
            } catch (IOException ex) {
                call.reject("无法启动本地联机服务: " + ex.getMessage());
                return;
            }
        }

        // Accept WebSocket clients on background thread
        executor.execute(() -> {
            while (serverRunning && wsServerSocket != null && !wsServerSocket.isClosed()) {
                try {
                    Socket sock = wsServerSocket.accept();
                    sock.setTcpNoDelay(true);
                    executor.execute(() -> handleClientSocket(sock));
                } catch (IOException ignored) {
                    if (!serverRunning) break;
                }
            }
        });

        // Broadcast room beacon over LAN UDP (works on Wi-Fi routers AND mobile hotspots!)
        executor.execute(() -> {
            DatagramSocket bcastSocket = null;
            try {
                bcastSocket = new DatagramSocket();
                bcastSocket.setBroadcast(true);
                while (broadcasting) {
                    try {
                        String ip = detectLocalIpv4();
                        if (ip != null && !ip.isEmpty()) {
                            JSONObject beacon = new JSONObject();
                            beacon.put("app", "pro-3d-billiards");
                            beacon.put("hostName", hostNick);
                            beacon.put("roomName", hostRoomName);
                            beacon.put("roomCode", roomCode);
                            beacon.put("ip", ip);
                            beacon.put("port", wsPort);
                            beacon.put("players", clients.size());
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
        scanning = true;

        try {
            WifiManager wm = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null) {
                multicastLock = wm.createMulticastLock("billiards_lan_scan");
                multicastLock.setReferenceCounted(false);
                multicastLock.acquire();
            }
        } catch (Exception ignored) {}

        executor.execute(() -> {
            try {
                discoveryListenSocket = new DatagramSocket(null);
                discoveryListenSocket.setReuseAddress(true);
                discoveryListenSocket.setBroadcast(true);
                discoveryListenSocket.bind(new InetSocketAddress(DISCOVERY_PORT));
                discoveryListenSocket.setSoTimeout(1500);

                byte[] buf = new byte[2048];
                while (scanning && discoveryListenSocket != null && !discoveryListenSocket.isClosed()) {
                    try {
                        DatagramPacket pkt = new DatagramPacket(buf, buf.length);
                        discoveryListenSocket.receive(pkt);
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
                        room.put("lastSeen", System.currentTimeMillis());

                        discoveredRooms.put(key, room);
                        emitRoomsUpdate();
                    } catch (java.net.SocketTimeoutException timeout) {
                        pruneStaleRooms();
                    } catch (Exception ignored) {}
                }
            } catch (Exception ignored) {
            } finally {
                if (discoveryListenSocket != null) {
                    discoveryListenSocket.close();
                    discoveryListenSocket = null;
                }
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
            if (now - seen > 5000) {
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

    private void stopHostInternal() {
        serverRunning = false;
        broadcasting = false;
        for (WsClientSession c : clients) {
            c.close();
        }
        clients.clear();
        if (wsServerSocket != null) {
            try {
                wsServerSocket.close();
            } catch (IOException ignored) {}
            wsServerSocket = null;
        }
    }

    private void stopDiscoveryInternal() {
        scanning = false;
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

    private void handleClientSocket(Socket socket) {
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
            clients.add(session);

            // 2. Relay WebSocket frames to all OTHER connected peers cleanly (supports 2 players + unlimited spectators!)
            while (serverRunning && !socket.isClosed()) {
                String msg = readWsTextFrame(in, out);
                if (msg == null) break;
                // Capture clientId from hello/join packets so disconnect notifications identify the exact peer
                if (session.clientId == null && msg.contains("\"clientId\"")) {
                    try {
                        JSONObject j = new JSONObject(msg);
                        String cid = j.optString("clientId", "");
                        if (!cid.isEmpty()) session.clientId = cid;
                    } catch (Exception ignored) {}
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
                if (!hasNewerSession) {
                    String leftJson = session.clientId != null
                            ? "{\"type\":\"peer-left\",\"clientId\":\"" + session.clientId.replace("\"", "") + "\"}"
                            : "{\"type\":\"peer-left\"}";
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
                frame.write((len >> (8 * i)) & 0xFF);
            }
        }
        frame.write(payload);
        out.write(frame.toByteArray());
        out.flush();
    }

    private static class WsClientSession {
        private final Socket socket;
        private final OutputStream out;
        volatile String clientId = null;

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
