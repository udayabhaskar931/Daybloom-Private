package app.daybloom.privatejournal;
import android.Manifest;
import android.app.*;
import android.os.*;
import android.net.Uri;
import android.view.*;
import android.graphics.Color;
import android.content.*;
import android.content.pm.PackageManager;
import android.webkit.*;
import android.util.Base64;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

public class Main extends Activity {
 static final String ORIGIN="https://appassets.androidplatform.net";
 static final int SELECT=31, PICK=32, RECORD=33;
 final ExecutorService io=Executors.newSingleThreadExecutor();
 final Set<String> granted=Collections.synchronizedSet(new HashSet<>());
 WebView browser;
 ValueCallback<Uri[]> chooser;
 PermissionRequest recorder;
 int pending=-1;
 int flags=Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
 boolean destroyed;
 private final class Shell extends WebViewClient {
  public boolean shouldOverrideUrlLoading(WebView b,WebResourceRequest r){return true;}
  public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
   Uri u=req.getUrl();
   String p=u.getPath();
   if("https".equals(u.getScheme())&&"appassets.androidplatform.net".equals(u.getAuthority())&&"GET".equals(req.getMethod())&&p!=null){
    if(p.equals("/"))p="/index.html";
    if(p.matches("/[A-Za-z0-9_.-]+")&&!p.contains("..")){
     try{
      InputStream asset=getAssets().open(p.substring(1));
      String mime=p.endsWith(".js")?"text/javascript":p.endsWith(".css")?"text/css":p.endsWith(".html")?"text/html":p.endsWith(".woff")?"font/woff":p.endsWith(".webp")?"image/webp":p.endsWith(".svg")?"image/svg+xml":p.endsWith(".png")?"image/png":"image/jpeg";
      return new WebResourceResponse(mime,mime.startsWith("text/")?"utf-8":null,asset);
     }catch(IOException ignored){}
    }
   }
   return new WebResourceResponse("text/plain","utf-8",404,"Not found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
  }
 }
 private final class Controls extends WebChromeClient {
  public boolean onShowFileChooser(WebView b,ValueCallback<Uri[]> callback,FileChooserParams params){
   if(chooser!=null)chooser.onReceiveValue(null);
   chooser=callback;
   Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);
   i.addCategory(Intent.CATEGORY_OPENABLE);
   String types=Arrays.toString(params.getAcceptTypes());
   i.setType(types.contains("image/")?"image/*":types.contains("video/")?"video/*":types.contains("audio/")?"audio/*":"*/*");
   i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
   try{startActivityForResult(i,SELECT);}catch(Exception e){chooser=null;callback.onReceiveValue(null);}
   return true;
  }
  public void onPermissionRequest(PermissionRequest r){
   if(!ORIGIN.equals(r.getOrigin().toString().replaceFirst("/$",""))||!Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)){r.deny();return;}
   if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
   else{recorder=r;requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},RECORD);}
  }
  public void onPermissionRequestCanceled(PermissionRequest r){if(recorder==r)recorder=null;}
 }
 public void onRequestPermissionsResult(int id,String[] p,int[] results){
  if(id==RECORD&&recorder!=null){
   if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)recorder.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
   else recorder.deny();
   recorder=null;
  }
 }
 public void onCreate(Bundle saved){
  super.onCreate(saved);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
  getWindow().setStatusBarColor(0xffd6e4ff);
  getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
  if(Build.VERSION.SDK_INT>=26)getWindow().getDecorView().setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
  browser=new WebView(this);
  browser.setBackgroundColor(Color.rgb(214,228,255));
  WebSettings s=browser.getSettings();
  s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setBlockNetworkLoads(true);
  s.setSaveFormData(false);s.setCacheMode(WebSettings.LOAD_NO_CACHE);
  s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  browser.setWebViewClient(new Shell());browser.setWebChromeClient(new Controls());
  browser.addJavascriptInterface(new Bridge(),"Bloom");
  if(Build.VERSION.SDK_INT>=35)browser.setOnApplyWindowInsetsListener((v,insets)->{
   android.graphics.Insets b=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
   v.setPadding(b.left,b.top,b.right,b.bottom);return insets;
  });
  setContentView(browser);
  for(UriPermission perm:getContentResolver().getPersistedUriPermissions())granted.add(perm.getUri().toString());
  browser.loadUrl(ORIGIN+"/");
 }
 @Override public void onBackPressed(){
  browser.evaluateJavascript("(function(){var d=document.querySelector('dialog[open]');if(d){d.dispatchEvent(new Event('cancel',{cancelable:true}));return true}return false})()",v->{if(!"true".equals(v))moveTaskToBack(true);});
 }
 @Override public void onDestroy(){destroyed=true;io.shutdownNow();browser.destroy();super.onDestroy();}
 void result(int id,String err,String value){
  runOnUiThread(()->{if(!destroyed)browser.evaluateJavascript("window.bloomResult&&window.bloomResult("+id+","+JSONObject.quote(err)+","+JSONObject.quote(value)+")",null);});
 }
 void picker(int id,String action,String data){
  if(pending!=-1){result(id,"A picker is already open.","");return;}
  pending=id;
  try{
   boolean create=action.equals("create");
   JSONObject options=new JSONObject(data);
   Intent i=new Intent(create?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT);
   i.addCategory(Intent.CATEGORY_OPENABLE);i.addFlags(flags|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
   i.setType(create?options.getString("mime"):"*/*");
   if(create)i.putExtra(Intent.EXTRA_TITLE,options.getString("name"));
   startActivityForResult(i,PICK);
  }catch(Exception e){pending=-1;result(id,"File picker is unavailable.","");}
 }
 protected void onActivityResult(int code,int ok,Intent data){
  super.onActivityResult(code,ok,data);
  if(code==SELECT&&chooser!=null){
   List<Uri> list=new ArrayList<>();
   if(ok==RESULT_OK&&data!=null){
    ClipData clip=data.getClipData();
    if(clip!=null){for(int i=0;i<clip.getItemCount();i++)list.add(clip.getItemAt(i).getUri());}
    else if(data.getData()!=null)list.add(data.getData());
   }
   list.removeIf(u->u==null||!"content".equals(u.getScheme()));
   chooser.onReceiveValue(list.isEmpty()?null:list.toArray(new Uri[0]));chooser=null;
  }
  if(code==PICK&&pending!=-1){
   int id=pending;pending=-1;
   Uri uri=ok==RESULT_OK&&data!=null?data.getData():null;
   if(uri==null||!"content".equals(uri.getScheme())){result(id,"Cancelled.","");return;}
   try{getContentResolver().takePersistableUriPermission(uri,data.getFlags()&flags);}catch(Exception ignored){}
   granted.add(uri.toString());
   io.execute(()->{
    String name="Selected diary";
    try(android.database.Cursor c=getContentResolver().query(uri,new String[]{"_display_name"},null,null,null)){if(c!=null&&c.moveToFirst())name=c.getString(0);}catch(Exception ignored){}
    result(id,"","{\"uri\":"+JSONObject.quote(uri.toString())+",\"name\":"+JSONObject.quote(name)+"}");
   });
  }
 }
 public final class Bridge {
  InputStream in;
  OutputStream out;
  Uri destination;
  File temp;
  void end(){
   if(in!=null)try{in.close();}catch(Exception ignored){}
   if(out!=null)try{out.close();}catch(Exception ignored){}
   if(temp!=null)temp.delete();
   in=null;out=null;temp=null;destination=null;
  }
  @JavascriptInterface public void send(int id,String action,String data){
   if(action.equals("create")||action.equals("choose")){runOnUiThread(()->picker(id,action,data));return;}
   io.execute(()->{
    try{
     String value="";
     if(action.equals("read")||action.equals("write")){
      end();
      if(!granted.contains(data))throw new SecurityException();
      Uri u=Uri.parse(data);
      if(action.equals("read")){
       in=getContentResolver().openInputStream(u);
       if(in==null)throw new IOException();
      }else{
       destination=u;temp=File.createTempFile("transfer",".tmp",getCacheDir());
       out=new BufferedOutputStream(new FileOutputStream(temp));
      }
     }else if(action.equals("next")){
      byte[] buf=new byte[384*1024];int n=in.read(buf);
      if(n>0)value=Base64.encodeToString(buf,0,n,Base64.NO_WRAP);
     }else if(action.equals("push")){
      out.write(Base64.decode(data,Base64.NO_WRAP));
     }else if(action.equals("finish")){
      out.close();out=null;
      try(InputStream src=new FileInputStream(temp);OutputStream dst=getContentResolver().openOutputStream(destination,"wt")){
       if(dst==null)throw new IOException();
       byte[] buf=new byte[128*1024];int len;
       while((len=src.read(buf))!=-1)dst.write(buf,0,len);
       dst.flush();
      }
      end();
     }else if(action.equals("end"))end();else throw new IOException();
     result(id,"",value);
    }catch(Exception e){
     end();result(id,"File unavailable. Reconnect the file, check free space or save a separate encrypted copy.","");
    }
   });
  }
 }
}
