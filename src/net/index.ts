/**
 * الرُّقَم — واجهة طبقة الشبكة.
 * 🅴 الوكيل ٥. لا يستورد أحد من داخل `src/net/` إلّا عبر هذا الملف.
 *
 * ⚠️ لا شيء من هذا موصول باللعبة بعد. نقاط الوصل في `src/net/README.md`.
 */

export * from './protocol';
export * from './Transport';
export * from './Session';
export * from './Replication';
export { MockServer, type MockServerOptions } from './mockServer';
// `Unsubscribe` يُعاد تصديره من Transport — لا نكرّره هنا.
export { Mursil } from './emitter';
