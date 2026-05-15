import { z } from 'zod'

export const loginSchema = z.object({
  identifier: z.string().min(1, '请输入邮箱或手机号'),
  password: z.string().min(1, '请输入密码'),
})

export const registerSchema = z.object({
  nickname: z.string().min(1, '请输入昵称').max(20, '昵称最多20个字符'),
  registerType: z.enum(['email', 'phone']),
  email: z.string().optional(),
  phone: z.string().optional(),
  password: z.string().min(8, '密码至少8位').regex(/[a-zA-Z]/, '密码需包含字母').regex(/[0-9]/, '密码需包含数字'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: '两次密码输入不一致',
  path: ['confirmPassword'],
}).refine((data) => {
  if (data.registerType === 'email') return !!data.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
  if (data.registerType === 'phone') return !!data.phone && /^1\d{10}$/.test(data.phone)
  return false
}, {
  message: '请填写有效的邮箱或手机号',
  path: ['email'],
})

export const profileSchema = z.object({
  nickname: z.string().min(1, '请输入昵称').max(20, '昵称最多20个字符'),
  email: z.string().email('请输入有效的邮箱地址').optional(),
})

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, '请输入原密码'),
  newPassword: z.string().min(8, '密码至少8位').regex(/[a-zA-Z]/, '密码需包含字母').regex(/[0-9]/, '密码需包含数字'),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: '两次密码输入不一致',
  path: ['confirmPassword'],
})

export const createProjectSchema = z.object({
  name: z.string().min(1, '请输入项目名称').max(30, '项目名称最多30个字符'),
  description: z.string().max(200, '描述最多200个字符').optional(),
})

export const createGroupSchema = z.object({
  name: z.string().min(1, '请输入组名').max(20, '组名最多20个字符'),
})

export const addMemberSchema = z.object({
  name: z.string().min(1, '请输入成员姓名').max(30, '姓名最多30个字符'),
})

export const scoreInputSchema = z.object({
  scoreValue: z.number().int().min(1, '分值必须为正数'),
  memo: z.string().max(100, '备注最多100个字符').optional(),
})

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type ProfileInput = z.infer<typeof profileSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
export type CreateProjectInput = z.infer<typeof createProjectSchema>
export type CreateGroupInput = z.infer<typeof createGroupSchema>
export type AddMemberInput = z.infer<typeof addMemberSchema>
export type ScoreInput = z.infer<typeof scoreInputSchema>
