// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A-fix1；修改：R4A-fix2 2026-11-22
import type { ZodError } from 'zod'

type ValidationIssue = ZodError['issues'][number]

function hasChinese(text: string): boolean {
  return /[\u3400-\u9fff]/.test(text)
}

function expectedTypeName(expected: string): string {
  const names: Record<string, string> = {
    string: '文字',
    number: '数字',
    boolean: 'true 或 false',
    object: '对象',
    array: '数组',
    tuple: '坐标数组（框需要 4 个数字，点需要 2 个数字）',
    record: '对象',
    null: 'null',
  }
  return names[expected] ?? expected
}

/**
 * 把 Zod 常见的英文默认消息换成中文，同时保留 schema 里已经写好的
 * 中文枚举/正则/自定义消息。路径由 formatZodError 统一补在文件名后。
 */
export function chineseZodMessage(issue: ValidationIssue): string {
  if (
    issue.code === 'invalid_type' &&
    'input' in issue &&
    issue.input === undefined
  ) {
    return '缺少必填字段'
  }
  if (hasChinese(issue.message)) {
    return issue.message
  }

  switch (issue.code) {
    case 'invalid_type': {
      return `类型不正确，应为${expectedTypeName(issue.expected)}`
    }
    case 'too_small': {
      const minimum = Number(issue.minimum)
      if (issue.origin === 'string') {
        return minimum <= 1 ? '不能为空' : `不能少于 ${minimum} 个字符`
      }
      if (issue.origin === 'array') {
        return `至少需要 ${minimum} 项`
      }
      if (issue.origin === 'number') {
        return issue.inclusive ? `不能小于 ${minimum}` : `必须大于 ${minimum}`
      }
      return `不能小于 ${minimum}`
    }
    case 'too_big': {
      const maximum = Number(issue.maximum)
      if (issue.origin === 'string') {
        return `不能超过 ${maximum} 个字符`
      }
      if (issue.origin === 'array') {
        return `不能超过 ${maximum} 项`
      }
      return `不能大于 ${maximum}`
    }
    case 'not_multiple_of':
      return `必须是 ${Number(issue.divisor)} 的整数倍`
    case 'unrecognized_keys':
      return `包含不认识的字段：${issue.keys.map(String).join('、')}`
    case 'invalid_value':
      return '取值不在允许范围内'
    case 'invalid_format':
      return '格式不正确'
    case 'invalid_union':
      return '不符合允许的格式'
    case 'custom':
      return issue.message || '内容不符合要求'
    default:
      return '格式不正确'
  }
}

export function formatZodPath(segments: ReadonlyArray<PropertyKey>): string {
  let result = ''
  for (const segment of segments) {
    if (typeof segment === 'number') {
      result += `[${segment}]`
    } else {
      const key = String(segment)
      result += result ? `.${key}` : key
    }
  }
  return result
}

/** 生成“文件名 的 字段 中文原因”形式的逐条错误。 */
export function formatZodError(fileName: string, error: ZodError): string[] {
  return error.issues.map((issue) => {
    const field = formatZodPath(issue.path)
    const message = chineseZodMessage(issue)
    return field
      ? `${fileName} 的 ${field} ${message}`
      : `${fileName} ${message}`
  })
}