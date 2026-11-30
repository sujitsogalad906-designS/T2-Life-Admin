
import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000',
  headers: {
    'Content-Type': 'application/json',
  },
})

export interface AuthUser {
  id: number
  full_name: string
  email: string
  is_active: boolean
  created_at: string
}

export interface AuthResponse {
  success: boolean
  message: string
  access_token: string
  user: AuthUser
}

export const saveAuthToken = (token: string) => {
  sessionStorage.setItem('life_admin_token', token)
}

export const clearAuthToken = () => {
  sessionStorage.removeItem('life_admin_token')
}

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('life_admin_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = String(error.config?.url || '')
    if (
      error.response?.status === 401 &&
      !requestUrl.includes('/api/auth/login') &&
      !requestUrl.includes('/api/auth/register')
    ) {
      clearAuthToken()
      if (window.location.pathname !== '/login') {
        window.location.assign('/login')
      }
    }
    return Promise.reject(error)
  },
)

export const registerUser = async (
  full_name: string,
  email: string,
  password: string,
): Promise<AuthResponse> => {
  const response = await api.post('/api/auth/register', {
    full_name, email, password,
  })
  return response.data
}

export const loginUser = async (
  email: string,
  password: string,
): Promise<AuthResponse> => {
  const response = await api.post('/api/auth/login', { email, password })
  return response.data
}

export const getCurrentUser = async (): Promise<AuthUser> => {
  const response = await api.get('/api/auth/me')
  return response.data.user
}

export const getDocumentFileBlob = async (id: number): Promise<Blob> => {
  const response = await api.get(`/api/documents/${id}/file`, {
    responseType: 'blob',
  })
  return response.data
}

// TASK INTERFACES

export interface Task {
  id: number
  title: string
  description: string | null
  status: string
  priority: string
  due_date: string | null
  created_at: string
  updated_at: string
}

export interface TaskInput {
  title: string
  description?: string
  priority?: 'low' | 'medium' | 'high'
  status?: 'pending' | 'in_progress' | 'completed'
  due_date?: string | null
}

// BILL INTERFACES

export interface Bill {
  id: number
  title: string
  category: string
  amount: number
  due_date: string
  status: 'upcoming' | 'paid' | 'overdue'
  is_recurring: boolean
  recurrence_interval: string | null
  notes: string | null
  created_at: string
}

export interface BillInput {
  title: string
  category: string
  amount: number
  due_date: string
  is_recurring?: boolean
  recurrence_interval?: string | null
  notes?: string | null
  status?: 'upcoming' | 'paid' | 'overdue'
}

// AI COMMAND INTERFACES

export type AIIntent =
  | 'create_task'
  | 'create_bill'
  | 'ask_clarification'
  | 'unsupported'

export interface AICommandResponse {
  success: boolean
  intent: AIIntent
  message: string
  task?: Task
  bill?: Bill
}

// TASK EXECUTION AGENT INTERFACES

export type AgentActionType =
  | 'create_task'
  | 'create_bill'
  | 'approval_required'
  | 'ask_clarification'
  | 'unsupported'

export interface AgentStep {
  step: number
  agent: string
  action_type: AgentActionType
  title: string
  description?: string
  priority?: 'low' | 'medium' | 'high'
  due_date?: string | null
  category?: string | null
  amount?: number | null
  is_recurring?: boolean
  recurrence_interval?: string | null
  requires_approval: boolean
  reason: string
}

export interface AgentPlan {
  status: string
  summary: string
  steps: AgentStep[]
}

export interface AgentPlanResponse {
  success: boolean
  message: string
  plan: AgentPlan
  approval_requests: Approval[]
}

export interface AgentExecuteResponse {
  success: boolean
  message: string
  created_count: number
  created_records: Array<Task | Bill>
}

export const createAgentPlan = async (
  command: string,
): Promise<AgentPlanResponse> => {
  const response = await api.post('/api/agent/plan', { command })
  return response.data
}

export const executeAgentPlan = async (
  plan: AgentPlan,
): Promise<AgentExecuteResponse> => {
  const response = await api.post('/api/agent/execute', { plan })
  return response.data
}

// DAILY PLANNER INTERFACES

export interface PlannerPriority {
  title: string
  reason: string
  type: 'task' | 'bill'
  urgency: 'urgent' | 'high' | 'medium' | 'low'
  due_date: string | null
}

export interface PlannerDeadline {
  title: string
  due_date: string
  type: 'task' | 'bill'
}

export interface DailyPlan {
  summary: string
  priorities: PlannerPriority[]
  recommendations: string[]
  upcoming_deadlines: PlannerDeadline[]
}

export interface DailyPlannerResponse {
  success: boolean
  date: string
  pending_tasks: number
  unpaid_bills: number
  plan: DailyPlan
}

// RENEWAL INTERFACES

export interface Renewal {
  id: number
  title: string
  category: string
  provider: string | null
  renewal_date: string
  amount: number | null
  status: 'active' | 'renewed' | 'cancelled'
  auto_renew: boolean
  reminder_days: number
  notes: string | null
  created_at: string
}

export interface RenewalInput {
  title: string
  category: string
  provider?: string | null
  renewal_date: string
  amount?: number | null
  auto_renew?: boolean
  reminder_days?: number
  status?: 'active' | 'renewed' | 'cancelled'
  notes?: string | null
}

// DOCUMENT INTERFACES

export interface Document {
  id: number
  title: string
  category: string
  file_name: string
  file_type: string | null
  file_size: number | null
  expiry_date: string | null
  notes: string | null
  created_at: string | null
}

export interface DocumentExtraction {
  success: boolean
  document_id: number
  title: string
  extracted_text: string
  character_count: number
}

// APPROVAL INTERFACES

export interface ApprovalPayload {
  type?: string
  title?: string
  amount?: string | number
  currency?: string
  source_command?: string
}

export interface Approval {
  id: number
  title: string
  description: string | null
  action_type: string
  status: 'pending' | 'approved' | 'rejected'
  requested_by: string
  decision_note: string | null
  created_at: string
  decided_at: string | null
  action_payload?: ApprovalPayload | null
  execution_status?: string
  executed_at?: string | null
}

export interface ApprovalExecutionResponse {
  success: boolean
  message: string
  simulation?: {
    title: string
    amount: string
    currency: string
    status: string
    real_payment_made: boolean
  }
  approval: Approval
}

// ACTIVITY INTERFACE

export interface Activity {
  id: number
  agent_name: string
  action: string
  details: string | null
  status: string
  error_message: string | null
  created_at: string
}

// TASK API FUNCTIONS

export const getTasks = async (): Promise<Task[]> => {
  const response = await api.get('/api/tasks/')
  return response.data.tasks
}

export const createTask = async (data: TaskInput): Promise<Task> => {
  const response = await api.post('/api/tasks/', data)
  return response.data.task
}

export const updateTask = async (
  id: number,
  data: Partial<TaskInput>,
): Promise<Task> => {
  const response = await api.patch(`/api/tasks/${id}`, data)
  return response.data.task
}

export const deleteTask = async (id: number): Promise<void> => {
  await api.delete(`/api/tasks/${id}`)
}

// AI COMMAND API

export const processAICommand = async (
  command: string,
): Promise<AICommandResponse> => {
  const response = await api.post('/api/ai/command', { command })
  return response.data
}

// DAILY PLANNER API

export const getDailyPlan = async (): Promise<DailyPlannerResponse> => {
  const response = await api.get('/api/planner/')
  return response.data
}

// BILL API FUNCTIONS

export const getBills = async (): Promise<Bill[]> => {
  const response = await api.get('/api/bills/')
  return response.data.bills
}

export const createBill = async (data: BillInput): Promise<Bill> => {
  const response = await api.post('/api/bills/', data)
  return response.data.bill
}

export const updateBill = async (
  id: number,
  data: Partial<BillInput>,
): Promise<Bill> => {
  const response = await api.patch(`/api/bills/${id}`, data)
  return response.data.bill
}

export const deleteBill = async (id: number): Promise<void> => {
  await api.delete(`/api/bills/${id}`)
}

// RENEWAL API FUNCTIONS

export const getRenewals = async (): Promise<Renewal[]> => {
  const response = await api.get('/api/renewals/')
  return response.data.renewals
}

export const createRenewal = async (
  data: RenewalInput,
): Promise<Renewal> => {
  const response = await api.post('/api/renewals/', data)
  return response.data.renewal
}

export const updateRenewal = async (
  id: number,
  data: Partial<RenewalInput>,
): Promise<Renewal> => {
  const response = await api.patch(`/api/renewals/${id}`, data)
  return response.data.renewal
}

export const deleteRenewal = async (id: number): Promise<void> => {
  await api.delete(`/api/renewals/${id}`)
}

// DOCUMENT API FUNCTIONS

export const getDocuments = async (): Promise<Document[]> => {
  const response = await api.get('/api/documents/')
  return response.data.documents
}

export const getDocumentFileUrl = (id: number): string => {
  return `${api.defaults.baseURL}/api/documents/${id}/file`
}

export const uploadDocument = async (
  data: FormData,
): Promise<Document> => {
  const response = await api.post('/api/documents/', data, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })

  return response.data.document
}

export const deleteDocument = async (id: number): Promise<void> => {
  await api.delete(`/api/documents/${id}`)
}

export const extractDocument = async (
  id: number,
): Promise<DocumentExtraction> => {
  const response = await api.get(`/api/documents/${id}/extract`)
  return response.data
}

// APPROVAL API FUNCTIONS

export const getApprovals = async (): Promise<Approval[]> => {
  const response = await api.get('/api/approvals/')
  return response.data.approvals
}

export const decideApproval = async (
  id: number,
  status: 'approved' | 'rejected',
  decision_note?: string,
): Promise<Approval> => {
  const response = await api.patch(`/api/approvals/${id}`, {
    status,
    decision_note,
  })
  return response.data.approval
}

export const deleteApproval = async (id: number): Promise<void> => {
  await api.delete(`/api/approvals/${id}`)
}

export const executeApproval = async (
  id: number,
): Promise<ApprovalExecutionResponse> => {
  const response = await api.post(`/api/approvals/${id}/execute`)
  return response.data
}

// ACTIVITY API FUNCTIONS

export const getActivities = async (): Promise<Activity[]> => {
  const response = await api.get('/api/activities/')
  return response.data.activities
}

export default api

