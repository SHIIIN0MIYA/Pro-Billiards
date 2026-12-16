package com.probilliards.pool;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.util.Locale;

@CapacitorPlugin(name="Honors")
public class HonorsPlugin extends Plugin {
    private TextToSpeech speaker;
    private boolean ready;
    private String pending;

    @PluginMethod public void say(PluginCall call) {
        String words=call.getString("words","");
        getActivity().runOnUiThread(()->{
            if(words.isEmpty()){
                stopVoice();
            } else if(words.length()<=32){
                pending=words;
                if(speaker==null){
                    speaker=new TextToSpeech(getContext(),status->{
                        if(status!=TextToSpeech.SUCCESS || speaker==null || speaker.getVoices()==null)return;
                        for(Voice voice:speaker.getVoices()){
                            if(!voice.isNetworkConnectionRequired() && voice.getLocale().getLanguage().equals(Locale.CHINESE.getLanguage())
                               && !voice.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)
                               && speaker.setVoice(voice)==TextToSpeech.SUCCESS){
                                ready=true;
                                speakPending();
                                return;
                            }
                        }
                    });
                }else speakPending();
            }
            call.resolve();
        });
    }
    private void speakPending(){
        if(!ready || pending==null)return;
        speaker.speak(pending,TextToSpeech.QUEUE_FLUSH,null,"quick");
        pending=null;
    }
    private void stopVoice(){
        pending=null;
        if(speaker!=null)speaker.stop();
    }
    @Override protected void handleOnPause(){stopVoice();}
    @Override protected void handleOnDestroy(){
        stopVoice();
        if(speaker!=null)speaker.shutdown();
        speaker=null;
    }

    @PluginMethod public void exportCareer(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json").putExtra(Intent.EXTRA_TITLE, "Billiards-"+System.currentTimeMillis()+".json");
        try { startActivityForResult(call, intent, "writeCareer"); }
        catch(Exception e) { call.reject("无法打开文件选择器",e); }
    }

    @ActivityCallback private void writeCareer(PluginCall call, ActivityResult result) {
        if(call==null) return;
        if(result.getResultCode()!=Activity.RESULT_OK || result.getData()==null || result.getData().getData()==null) {
            call.reject("已取消");
            return;
        }
        try(OutputStream out=getContext().getContentResolver().openOutputStream(result.getData().getData())) {
            out.write(call.getString("data","").getBytes(java.nio.charset.StandardCharsets.UTF_8));
        } catch(Exception e) { call.reject("无法写入存档",e); return; }
        call.resolve();
    }

    @PluginMethod public void savePhoto(PluginCall call){
        String name="Billiards-"+System.currentTimeMillis()+".jpg";
        if(Build.VERSION.SDK_INT<29){
            Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("image/jpeg").putExtra(Intent.EXTRA_TITLE,name);
            try {startActivityForResult(call,intent,"saveAs");}
            catch(Exception e){call.reject("无法打开保存位置");}
            return;
        }
        ContentValues values=new ContentValues();
        values.put(MediaStore.Images.Media.DISPLAY_NAME,name);
        values.put(MediaStore.Images.Media.MIME_TYPE,"image/jpeg");
        values.put(MediaStore.Images.Media.RELATIVE_PATH,"Pictures/Billiards");
        values.put(MediaStore.Images.Media.IS_PENDING,1);
        try{
            Uri uri=getContext().getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,values);
            write(call,uri,true);
        }catch(Exception e){call.reject("相册不可用");}
    }
    @ActivityCallback private void saveAs(PluginCall call,ActivityResult result){
        if(call==null)return;
        if(result.getResultCode()!=Activity.RESULT_OK || result.getData()==null){call.reject("取消保存");return;}
        write(call,result.getData().getData(),false);
    }
    private void write(PluginCall call,Uri uri,boolean album){
        ContentResolver resolver=getContext().getContentResolver();
        try{
            if(uri==null)throw new IllegalStateException();
            try(OutputStream out=resolver.openOutputStream(uri)){
                out.write(Base64.decode(call.getString("jpeg",""),Base64.DEFAULT));
            }
            if(album){
                ContentValues done=new ContentValues();
                done.put(MediaStore.Images.Media.IS_PENDING,0);
                if(resolver.update(uri,done,null,null)<1)throw new IllegalStateException();
            }
            call.resolve();
        }catch(Exception e){
            if(album && uri!=null)try{resolver.delete(uri,null,null);}catch(Exception ignored){}
            call.reject("保存失败");
        }
    }
}
