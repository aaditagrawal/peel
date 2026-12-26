package expo.modules.whatsappstickers

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.atomic.AtomicReference

// Activity callbacks can precede React startup. Keep the latest share until JS takes it.
private val pending = AtomicReference<String?>()

class SharedTextPackage : Package, ReactActivityLifecycleListener {
  override fun createReactActivityLifecycleListeners(activityContext: Context?) = listOf(this)

  override fun onCreate(activity: Activity, savedInstanceState: Bundle?) {
    val intent = activity.intent ?: return
    if (savedInstanceState == null && intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0) {
      onNewIntent(intent)
    }
  }

  override fun onNewIntent(intent: Intent): Boolean {
    if (intent.action != Intent.ACTION_SEND || intent.type != "text/plain") return false
    val text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString() ?: return false
    intent.removeExtra(Intent.EXTRA_TEXT)
    pending.set(text)
    return true
  }
}

class SharedTextModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PeelSharedText")
    Events("onShare")
    Function("take") { pending.getAndSet(null) }
    OnStartObserving("onShare") { notifyPending() }
    OnNewIntent { notifyPending() }
    OnActivityEntersForeground { notifyPending() }
  }

  private fun notifyPending() {
    if (pending.get() != null) sendEvent("onShare")
  }
}
