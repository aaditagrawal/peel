#include "quickjs.h"
#include <string.h>
#include <time.h>

static int expired(JSContext *ctx, void *deadline) {
    struct timespec now;
    clock_gettime(CLOCK_MONOTONIC, &now);
    return now.tv_sec >= *(time_t *)deadline;
}

// Called from the embedded Python runtime. No host bindings enter the JS context.
int solve(const char *script, char *out, size_t capacity) {
    JSRuntime *rt = JS_NewRuntime();
    if (!rt) return 0;
    JS_SetMemoryLimit(rt, 288 * 1024 * 1024);
    struct timespec now;
    clock_gettime(CLOCK_MONOTONIC, &now);
    time_t deadline = now.tv_sec + 45;
    JS_SetInterruptHandler(rt, expired, &deadline);
    JSContext *ctx = JS_NewContext(rt);
    int ok = 0;
    if (ctx) {
        JSValue result = JS_Eval(ctx, script, strlen(script), "solver.js", JS_EVAL_TYPE_GLOBAL);
        if (JS_IsString(result)) {
            size_t n;
            const char *text = JS_ToCStringLen(ctx, &n, result);
            if (text && n < capacity) {
                memcpy(out, text, n + 1);
                ok = 1;
            }
            if (text) JS_FreeCString(ctx, text);
        }
        JS_FreeValue(ctx, result);
        JS_FreeContext(ctx);
    }
    JS_FreeRuntime(rt);
    return ok;
}
