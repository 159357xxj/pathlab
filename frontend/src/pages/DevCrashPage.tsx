// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7
/**
 * 只在开发模式注册的“故意出错”页面，用来验证全局错误边界和截图。
 * 它不会出现在构建产物里（App.tsx 用 import.meta.env.DEV 判断），也不属于教学内容。
 */
export function DevCrashPage(): never {
  throw new Error('这是一个故意触发的错误，用于检查错误边界。')
}