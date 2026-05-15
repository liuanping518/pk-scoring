export const PRESET_SCORES = [100, 200, 500, 1000] as const

export const SCORE_COLORS: Record<number, string> = {
  100: 'bg-green-500 hover:bg-green-600 active:bg-green-700',
  200: 'bg-green-600 hover:bg-green-700 active:bg-green-800',
  500: 'bg-blue-500 hover:bg-blue-600 active:bg-blue-700',
  1000: 'bg-purple-500 hover:bg-purple-600 active:bg-purple-700',
}

export const RANK_MEDALS = {
  1: { label: '冠军', icon: '👑', bg: 'bg-gradient-to-r from-yellow-400 to-amber-500', text: 'text-white', border: 'border-amber-300' },
  2: { label: '亚军', icon: '🥈', bg: 'bg-gradient-to-r from-gray-300 to-gray-400', text: 'text-white', border: 'border-gray-300' },
  3: { label: '季军', icon: '🥉', bg: 'bg-gradient-to-r from-orange-300 to-amber-400', text: 'text-white', border: 'border-orange-200' },
} as const

export const REVOKE_WINDOW_MINUTES = 5

export const SCORE_REASON_PRESETS = ['抢答正确', '团队协作', '创意突出', '完成挑战', '积极发言', '纪律优秀', '作业优秀', '其他']

export const CLEAR_PASSWORD = '54321'

export const APP_NAME = 'PK 记分系统'
