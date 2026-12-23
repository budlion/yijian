package studio.yijian.offline;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.view.*;
import android.widget.FrameLayout;

public final class BoardActivity extends Activity {
  private WebView view;
  @Override public void onCreate(Bundle saved) {
    super.onCreate(saved);
    FrameLayout frame = new FrameLayout(this);
    frame.setBackgroundColor(0xfffae6d0);
    frame.setOnApplyWindowInsetsListener((v, insets) -> {
      v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                   insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
      return insets;
    });
    view = new WebView(this);
    frame.addView(view);
    setContentView(frame);
    WebSettings settings=view.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setBlockNetworkLoads(true);
    view.setWebViewClient(new WebViewClient(){
      public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r){return true;}
    });
    view.loadUrl("file:///android_asset/index.html");
  }
  @Override public void onPause(){view.onPause();super.onPause();}
  @Override public void onResume(){super.onResume();view.onResume();}
  @Override public void onBackPressed(){
    view.evaluateJavascript("if(modal.open)modal.close();else if(screen!=='home')home(true);else home()",null);
  }
}
