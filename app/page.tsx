'use client'

import React, { useState, useCallback, useRef } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { cn } from '@/lib/utils'
import {
  HiOutlineUserGroup,
  HiOutlineDocumentSearch,
  HiOutlineBriefcase,
  HiOutlineUpload,
  HiOutlineMail,
  HiOutlinePhone,
  HiOutlineAcademicCap,
  HiOutlineBadgeCheck,
  HiOutlineChevronDown,
  HiOutlineChevronUp,
  HiOutlineX,
  HiOutlineCheckCircle,
  HiOutlineExclamationCircle,
  HiOutlineExclamation,
  HiOutlineRefresh,
  HiOutlineTrash,
  HiOutlineDocumentText,
  HiOutlineChatAlt2,
  HiOutlinePlus,
  HiOutlineMinus,
  HiOutlineStatusOnline,
  HiOutlineClipboardCheck,
  HiOutlineInformationCircle,
} from 'react-icons/hi'
import { AiOutlineLoading3Quarters } from 'react-icons/ai'

const MANAGER_AGENT_ID = '699a9e4a524b96c0c11e1cd0'

// --- Types ---

interface Education {
  degree: string
  institution: string
}

interface RankedCandidate {
  rank: number
  name: string
  match_score: number
  top_matching_skills: string[]
  experience_summary: string
  reasoning: string
  strengths: string[]
  gaps: string[]
  email: string
  phone: string
  education: Education[]
  certifications: string[]
}

interface SlackNotification {
  notification_sent: boolean
  channel_name: string
  candidates_notified: number
}

interface ScreeningResult {
  ranked_candidates: RankedCandidate[]
  job_title: string
  total_candidates: number
  screening_summary: string
  slack_notification: SlackNotification
  pipeline_status: string
}

// --- Sample data ---

const SAMPLE_RESULT: ScreeningResult = {
  ranked_candidates: [
    {
      rank: 1,
      name: 'Sarah Chen',
      match_score: 94,
      top_matching_skills: ['React', 'TypeScript', 'Node.js', 'System Design', 'AWS'],
      experience_summary: '8 years of full-stack development experience with a focus on scalable web applications at Fortune 500 companies.',
      reasoning: 'Sarah demonstrates exceptional technical depth across all required technologies, combined with strong leadership experience and a track record of delivering complex projects on time.',
      strengths: ['Deep expertise in React and TypeScript', 'Led teams of 5-10 engineers', 'Strong system design skills', 'AWS certified solutions architect'],
      gaps: ['No experience with GraphQL mentioned', 'Limited mobile development background'],
      email: 'sarah.chen@email.com',
      phone: '+1 (555) 234-5678',
      education: [{ degree: 'M.S. Computer Science', institution: 'Stanford University' }],
      certifications: ['AWS Solutions Architect Professional', 'Google Cloud Developer'],
    },
    {
      rank: 2,
      name: 'Marcus Johnson',
      match_score: 87,
      top_matching_skills: ['React', 'Python', 'Docker', 'CI/CD', 'PostgreSQL'],
      experience_summary: '6 years of experience building enterprise SaaS platforms with emphasis on DevOps and cloud infrastructure.',
      reasoning: 'Marcus brings strong DevOps expertise and a solid foundation in React development. His experience with CI/CD pipelines and containerization is a strong asset.',
      strengths: ['Expert in containerization and Docker', 'Strong CI/CD pipeline design', 'Full-stack Python and React', 'Open source contributor'],
      gaps: ['TypeScript experience limited to 2 years', 'No formal leadership role mentioned'],
      email: 'marcus.j@email.com',
      phone: '+1 (555) 345-6789',
      education: [{ degree: 'B.S. Software Engineering', institution: 'MIT' }],
      certifications: ['Docker Certified Associate', 'Kubernetes Administrator'],
    },
    {
      rank: 3,
      name: 'Priya Patel',
      match_score: 82,
      top_matching_skills: ['JavaScript', 'React', 'MongoDB', 'Agile', 'REST APIs'],
      experience_summary: '5 years of front-end focused development with strong Agile methodology experience.',
      reasoning: 'Priya has solid React skills and good understanding of Agile practices. Her front-end expertise aligns well, though backend experience could be deeper.',
      strengths: ['Strong front-end architecture skills', 'Scrum Master certified', 'Excellent communication skills', 'Mentoring junior developers'],
      gaps: ['Backend experience primarily limited to Node.js', 'No cloud certification', 'Limited system design experience'],
      email: 'priya.patel@email.com',
      phone: '+1 (555) 456-7890',
      education: [{ degree: 'B.S. Computer Science', institution: 'UC Berkeley' }, { degree: 'UX Design Certificate', institution: 'General Assembly' }],
      certifications: ['Certified Scrum Master'],
    },
    {
      rank: 4,
      name: 'David Kim',
      match_score: 71,
      top_matching_skills: ['Java', 'Spring Boot', 'React', 'SQL', 'Microservices'],
      experience_summary: '4 years of enterprise Java development transitioning to full-stack with React.',
      reasoning: 'David has strong backend fundamentals but is still developing his React expertise. His Java and microservices background provides a solid engineering foundation.',
      strengths: ['Strong Java and Spring Boot expertise', 'Microservices architecture experience', 'Database optimization skills'],
      gaps: ['React experience limited to 1.5 years', 'No TypeScript experience', 'Limited cloud platform exposure'],
      email: 'david.kim@email.com',
      phone: '+1 (555) 567-8901',
      education: [{ degree: 'B.S. Information Technology', institution: 'Georgia Tech' }],
      certifications: [],
    },
  ],
  job_title: 'Senior Software Engineer',
  total_candidates: 4,
  screening_summary: 'Analyzed 4 candidate resumes for the Senior Software Engineer position. Sarah Chen leads with a 94% match score demonstrating exceptional full-stack expertise. Marcus Johnson follows closely at 87% with strong DevOps skills. All candidates meet minimum qualifications with varying levels of alignment to the role requirements.',
  slack_notification: {
    notification_sent: true,
    channel_name: '#hiring-engineering',
    candidates_notified: 3,
  },
  pipeline_status: 'completed',
}

// --- Markdown renderer ---

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// --- Utility ---

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function getRankColor(rank: number): string {
  if (rank === 1) return '#D4A853'
  if (rank === 2) return '#A0A0A0'
  if (rank === 3) return '#CD7F32'
  return 'hsl(var(--muted-foreground))'
}

function getScoreColor(score: number): string {
  if (score >= 80) return 'hsl(173, 58%, 39%)'
  if (score >= 60) return 'hsl(43, 74%, 66%)'
  return 'hsl(0, 84%, 60%)'
}

function getScoreBarClass(score: number): string {
  if (score >= 80) return 'bg-[hsl(173,58%,39%)]'
  if (score >= 60) return 'bg-[hsl(43,74%,66%)]'
  return 'bg-destructive'
}

// --- ErrorBoundary ---

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Candidate Card ---

function CandidateCard({ candidate }: { candidate: RankedCandidate }) {
  const [expanded, setExpanded] = useState(false)
  const skills = Array.isArray(candidate?.top_matching_skills) ? candidate.top_matching_skills : []
  const strengths = Array.isArray(candidate?.strengths) ? candidate.strengths : []
  const gaps = Array.isArray(candidate?.gaps) ? candidate.gaps : []
  const education = Array.isArray(candidate?.education) ? candidate.education : []
  const certifications = Array.isArray(candidate?.certifications) ? candidate.certifications : []

  return (
    <div className="backdrop-blur-md bg-white/75 border border-white/[0.18] shadow-md rounded-xl overflow-hidden transition-all duration-300 hover:shadow-lg">
      <div className="p-5">
        <div className="flex items-start gap-4">
          {/* Rank Badge */}
          <div
            className="flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-sm"
            style={{ backgroundColor: getRankColor(candidate?.rank ?? 99) }}
          >
            #{candidate?.rank ?? '-'}
          </div>

          {/* Main Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h3 className="text-lg font-semibold text-foreground tracking-tight">
                {candidate?.name ?? 'Unknown Candidate'}
              </h3>
              <div className="flex items-center gap-2">
                <span
                  className="text-sm font-semibold px-2.5 py-0.5 rounded-full text-white"
                  style={{ backgroundColor: getScoreColor(candidate?.match_score ?? 0) }}
                >
                  {candidate?.match_score ?? 0}%
                </span>
              </div>
            </div>

            {/* Score bar */}
            <div className="mt-2 w-full bg-muted rounded-full h-2 overflow-hidden">
              <div
                className={cn('h-full rounded-full transition-all duration-500', getScoreBarClass(candidate?.match_score ?? 0))}
                style={{ width: `${Math.min(candidate?.match_score ?? 0, 100)}%` }}
              />
            </div>

            {/* Skills */}
            {skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {skills.map((skill, idx) => (
                  <span
                    key={idx}
                    className="text-xs px-2 py-0.5 rounded-md bg-accent text-accent-foreground font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            )}

            {/* Experience summary */}
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              {candidate?.experience_summary ?? ''}
            </p>
          </div>
        </div>

        {/* Expand toggle */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-3 w-full flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors py-1.5 rounded-lg hover:bg-muted/50"
        >
          {expanded ? (
            <>
              <HiOutlineChevronUp className="w-3.5 h-3.5" />
              Hide Details
            </>
          ) : (
            <>
              <HiOutlineChevronDown className="w-3.5 h-3.5" />
              Show Details
            </>
          )}
        </button>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="border-t border-border/50 bg-muted/30 px-5 py-4 space-y-4">
          {/* Reasoning */}
          {candidate?.reasoning && (
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                Reasoning
              </h4>
              <div className="text-sm text-foreground leading-relaxed">
                {renderMarkdown(candidate.reasoning)}
              </div>
            </div>
          )}

          {/* Strengths & Gaps */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {strengths.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                  Strengths
                </h4>
                <ul className="space-y-1">
                  {strengths.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <HiOutlineCheckCircle className="w-4 h-4 text-[hsl(173,58%,39%)] flex-shrink-0 mt-0.5" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {gaps.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                  Gaps
                </h4>
                <ul className="space-y-1">
                  {gaps.map((g, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <HiOutlineExclamation className="w-4 h-4 text-[hsl(43,74%,66%)] flex-shrink-0 mt-0.5" />
                      <span>{g}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Contact / Education / Certs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-border/30">
            {/* Contact */}
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                Contact
              </h4>
              <div className="space-y-1">
                {candidate?.email && (
                  <div className="flex items-center gap-1.5 text-sm">
                    <HiOutlineMail className="w-3.5 h-3.5 text-muted-foreground" />
                    <a href={`mailto:${candidate.email}`} className="text-primary hover:underline truncate">
                      {candidate.email}
                    </a>
                  </div>
                )}
                {candidate?.phone && (
                  <div className="flex items-center gap-1.5 text-sm">
                    <HiOutlinePhone className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>{candidate.phone}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Education */}
            {education.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                  Education
                </h4>
                <div className="space-y-1">
                  {education.map((edu, idx) => (
                    <div key={idx} className="flex items-start gap-1.5 text-sm">
                      <HiOutlineAcademicCap className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0 mt-0.5" />
                      <span>
                        {edu?.degree ?? ''}{edu?.institution ? ` - ${edu.institution}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Certifications */}
            {certifications.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                  Certifications
                </h4>
                <div className="space-y-1">
                  {certifications.map((cert, idx) => (
                    <div key={idx} className="flex items-start gap-1.5 text-sm">
                      <HiOutlineBadgeCheck className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0 mt-0.5" />
                      <span>{cert}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// --- Agent Status Section ---

function AgentStatus({ activeAgentId, loading }: { activeAgentId: string | null; loading: boolean }) {
  const agents = [
    { id: MANAGER_AGENT_ID, name: 'Screening Coordinator', role: 'Orchestrates the full screening pipeline' },
    { id: 'sub-1', name: 'Resume Analysis Agent', role: 'Extracts and analyzes resume data' },
    { id: 'sub-2', name: 'Candidate Ranking Agent', role: 'Scores and ranks candidates against job criteria' },
    { id: 'sub-3', name: 'Slack Notifier Agent', role: 'Sends top candidate notifications to Slack' },
  ]

  return (
    <div className="backdrop-blur-md bg-white/75 border border-white/[0.18] shadow-md rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <HiOutlineInformationCircle className="w-4 h-4 text-muted-foreground" />
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          AI Agents
        </h3>
      </div>
      <div className="space-y-2">
        {agents.map((agent) => {
          const isActive = loading && (activeAgentId === agent.id || (agent.id !== MANAGER_AGENT_ID && activeAgentId === MANAGER_AGENT_ID))
          return (
            <div key={agent.id} className="flex items-center gap-2.5">
              <div className={cn('w-2 h-2 rounded-full flex-shrink-0', isActive ? 'bg-[hsl(173,58%,39%)] animate-pulse' : 'bg-border')} />
              <div className="min-w-0">
                <p className="text-xs font-medium text-foreground truncate">{agent.name}</p>
                <p className="text-[10px] text-muted-foreground truncate">{agent.role}</p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// --- Main Page ---

export default function Page() {
  // Form state
  const [jobTitle, setJobTitle] = useState('')
  const [jobRequirements, setJobRequirements] = useState('')
  const [channelName, setChannelName] = useState('')
  const [topN, setTopN] = useState(3)
  const [files, setFiles] = useState<File[]>([])
  const [isDragOver, setIsDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Result state
  const [result, setResult] = useState<ScreeningResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [showSlackBanner, setShowSlackBanner] = useState(true)

  // Sample data toggle
  const [showSample, setShowSample] = useState(false)

  const displayResult = showSample ? SAMPLE_RESULT : result

  // File handling
  const handleFileDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
    const droppedFiles = Array.from(e.dataTransfer.files).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    )
    if (droppedFiles.length > 0) {
      setFiles((prev) => [...prev, ...droppedFiles])
    }
  }, [])

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files
    if (selected) {
      const pdfFiles = Array.from(selected).filter(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      )
      setFiles((prev) => [...prev, ...pdfFiles])
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [])

  const removeFile = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const clearAll = useCallback(() => {
    setJobTitle('')
    setJobRequirements('')
    setChannelName('')
    setTopN(3)
    setFiles([])
    setResult(null)
    setError(null)
    setShowSample(false)
  }, [])

  // Screen candidates
  const handleScreen = useCallback(async () => {
    if (files.length === 0 || !jobRequirements.trim()) return

    setLoading(true)
    setError(null)
    setResult(null)
    setActiveAgentId(MANAGER_AGENT_ID)
    setShowSlackBanner(true)

    try {
      // 1. Upload files
      const uploadResult = await uploadFiles(files)
      if (!uploadResult.success || !Array.isArray(uploadResult.asset_ids) || uploadResult.asset_ids.length === 0) {
        setError('Failed to upload resume files. Please try again.')
        setLoading(false)
        setActiveAgentId(null)
        return
      }
      const assetIds = uploadResult.asset_ids

      // 2. Build prompt
      const effectiveChannel = channelName.trim() || '#hiring-channel'
      const effectiveTitle = jobTitle.trim() || 'the specified position'

      const prompt = `Screen the following candidates for the position of "${effectiveTitle}".

Job Requirements:
${jobRequirements.trim()}

Slack Configuration:
- Channel: ${effectiveChannel}
- Send top ${topN} candidates

Please analyze all uploaded resumes, rank candidates against the job requirements, and send the top ${topN} candidates to the Slack channel ${effectiveChannel}.`

      // 3. Call agent
      const agentResult: AIAgentResponse = await callAIAgent(prompt, MANAGER_AGENT_ID, { assets: assetIds })

      if (agentResult.success && agentResult.response?.result) {
        let parsed = agentResult.response.result
        if (typeof parsed === 'string') {
          parsed = parseLLMJson(parsed)
        }

        const candidates = Array.isArray(parsed?.ranked_candidates) ? parsed.ranked_candidates : []
        const screeningData: ScreeningResult = {
          ranked_candidates: candidates,
          job_title: parsed?.job_title ?? effectiveTitle,
          total_candidates: parsed?.total_candidates ?? candidates.length,
          screening_summary: parsed?.screening_summary ?? '',
          slack_notification: parsed?.slack_notification ?? {
            notification_sent: false,
            channel_name: effectiveChannel,
            candidates_notified: 0,
          },
          pipeline_status: parsed?.pipeline_status ?? 'completed',
        }
        setResult(screeningData)
      } else {
        setError(agentResult.error ?? agentResult.response?.message ?? 'Screening failed. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }, [files, jobTitle, jobRequirements, channelName, topN])

  const canSubmit = files.length > 0 && jobRequirements.trim().length > 0

  return (
    <ErrorBoundary>
      <div
        className="min-h-screen text-foreground font-sans"
        style={{
          background: 'linear-gradient(135deg, hsl(210 20% 97%) 0%, hsl(220 25% 95%) 35%, hsl(200 20% 96%) 70%, hsl(230 15% 97%) 100%)',
          letterSpacing: '-0.01em',
          lineHeight: '1.55',
        }}
      >
        {/* Header */}
        <header className="sticky top-0 z-30 backdrop-blur-md bg-white/75 border-b border-white/[0.18] shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-sm">
                <HiOutlineUserGroup className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground tracking-tight">
                  HR Candidate Screening
                </h1>
                <p className="text-xs text-muted-foreground">
                  AI-Powered Resume Analysis & Ranking
                </p>
              </div>
            </div>

            {/* Sample Data Toggle */}
            <div className="flex items-center gap-2.5">
              <span className="text-xs text-muted-foreground font-medium">Sample Data</span>
              <button
                onClick={() => setShowSample(!showSample)}
                className={cn(
                  'relative w-10 h-[22px] rounded-full transition-colors duration-200',
                  showSample ? 'bg-primary' : 'bg-border'
                )}
                role="switch"
                aria-checked={showSample}
              >
                <span
                  className={cn(
                    'absolute top-[3px] left-[3px] w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200',
                    showSample ? 'translate-x-[18px]' : 'translate-x-0'
                  )}
                />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Left Panel - Configuration */}
            <aside className="w-full lg:w-[35%] flex-shrink-0 space-y-4">
              <div
                className="rounded-xl border border-border/50 shadow-md overflow-hidden"
                style={{ backgroundColor: 'hsl(210 40% 97%)' }}
              >
                {/* Job Details */}
                <div className="p-5 border-b border-border/30">
                  <div className="flex items-center gap-2 mb-4">
                    <HiOutlineBriefcase className="w-4.5 h-4.5 text-foreground" />
                    <h2 className="text-sm font-semibold text-foreground tracking-tight">
                      Job Details
                    </h2>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">
                        Job Title
                      </label>
                      <input
                        type="text"
                        value={showSample ? 'Senior Software Engineer' : jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                        placeholder="e.g., Senior Software Engineer"
                        disabled={showSample}
                        className="w-full px-3 py-2 text-sm bg-white border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-primary transition-colors placeholder:text-muted-foreground/60 disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">
                        Job Requirements *
                      </label>
                      <textarea
                        value={showSample ? 'Required: 5+ years React/TypeScript, Node.js, AWS. Strong system design skills. Experience leading engineering teams. CI/CD pipeline expertise preferred.' : jobRequirements}
                        onChange={(e) => setJobRequirements(e.target.value)}
                        placeholder="List required skills, experience, qualifications..."
                        rows={4}
                        disabled={showSample}
                        className="w-full px-3 py-2 text-sm bg-white border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-primary transition-colors placeholder:text-muted-foreground/60 resize-none disabled:opacity-60"
                      />
                    </div>
                  </div>
                </div>

                {/* Resume Upload */}
                <div className="p-5 border-b border-border/30">
                  <div className="flex items-center gap-2 mb-4">
                    <HiOutlineDocumentText className="w-4.5 h-4.5 text-foreground" />
                    <h2 className="text-sm font-semibold text-foreground tracking-tight">
                      Candidate Resumes
                    </h2>
                    {(showSample || files.length > 0) && (
                      <span className="ml-auto text-[10px] font-semibold bg-primary text-primary-foreground px-1.5 py-0.5 rounded-full">
                        {showSample ? '4' : files.length}
                      </span>
                    )}
                  </div>

                  {showSample ? (
                    <div className="space-y-2">
                      {['Sarah_Chen_Resume.pdf', 'Marcus_Johnson_Resume.pdf', 'Priya_Patel_Resume.pdf', 'David_Kim_Resume.pdf'].map((name, idx) => (
                        <div key={idx} className="flex items-center gap-2.5 bg-white rounded-lg px-3 py-2 border border-border/50">
                          <HiOutlineDocumentText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          <span className="text-xs font-medium text-foreground truncate flex-1">{name}</span>
                          <span className="text-[10px] text-muted-foreground">245 KB</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      {/* Dropzone */}
                      <div
                        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true) }}
                        onDragLeave={() => setIsDragOver(false)}
                        onDrop={handleFileDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className={cn(
                          'border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-all duration-200',
                          isDragOver
                            ? 'border-primary bg-primary/5'
                            : 'border-border hover:border-muted-foreground/40 hover:bg-white/50'
                        )}
                      >
                        <HiOutlineUpload className={cn('w-8 h-8 mx-auto mb-2 transition-colors', isDragOver ? 'text-primary' : 'text-muted-foreground/50')} />
                        <p className="text-xs font-medium text-foreground">
                          Drop PDF files here or click to browse
                        </p>
                        <p className="text-[10px] text-muted-foreground mt-1">
                          Accepts .pdf files only
                        </p>
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,application/pdf"
                        multiple
                        onChange={handleFileInput}
                        className="hidden"
                      />

                      {/* File List */}
                      {files.length > 0 && (
                        <div className="mt-3 space-y-1.5">
                          {files.map((file, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2.5 bg-white rounded-lg px-3 py-2 border border-border/50 group"
                            >
                              <HiOutlineDocumentText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                              <span className="text-xs font-medium text-foreground truncate flex-1">
                                {file.name}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                {formatFileSize(file.size)}
                              </span>
                              <button
                                onClick={(e) => { e.stopPropagation(); removeFile(idx) }}
                                className="p-0.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                              >
                                <HiOutlineX className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Slack Settings */}
                <div className="p-5 border-b border-border/30">
                  <div className="flex items-center gap-2 mb-4">
                    <HiOutlineChatAlt2 className="w-4.5 h-4.5 text-foreground" />
                    <h2 className="text-sm font-semibold text-foreground tracking-tight">
                      Slack Notification
                    </h2>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">
                        Channel Name
                      </label>
                      <input
                        type="text"
                        value={showSample ? '#hiring-engineering' : channelName}
                        onChange={(e) => setChannelName(e.target.value)}
                        placeholder="#hiring-channel"
                        disabled={showSample}
                        className="w-full px-3 py-2 text-sm bg-white border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-primary transition-colors placeholder:text-muted-foreground/60 disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">
                        Top Candidates to Notify
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setTopN((prev) => Math.max(1, prev - 1))}
                          disabled={showSample || topN <= 1}
                          className="w-8 h-8 flex items-center justify-center rounded-lg border border-border bg-white hover:bg-muted text-foreground transition-colors disabled:opacity-40"
                        >
                          <HiOutlineMinus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={showSample ? 3 : topN}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10)
                            if (!isNaN(val)) setTopN(Math.min(20, Math.max(1, val)))
                          }}
                          disabled={showSample}
                          className="w-14 text-center px-2 py-1.5 text-sm bg-white border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring/20 disabled:opacity-60"
                        />
                        <button
                          onClick={() => setTopN((prev) => Math.min(20, prev + 1))}
                          disabled={showSample || topN >= 20}
                          className="w-8 h-8 flex items-center justify-center rounded-lg border border-border bg-white hover:bg-muted text-foreground transition-colors disabled:opacity-40"
                        >
                          <HiOutlinePlus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="p-5 space-y-2.5">
                  <button
                    onClick={handleScreen}
                    disabled={loading || showSample || !canSubmit}
                    className={cn(
                      'w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 shadow-sm',
                      loading || showSample || !canSubmit
                        ? 'bg-primary/50 text-primary-foreground/70 cursor-not-allowed'
                        : 'bg-primary text-primary-foreground hover:bg-primary/90 hover:shadow-md active:scale-[0.98]'
                    )}
                  >
                    {loading ? (
                      <>
                        <AiOutlineLoading3Quarters className="w-4 h-4 animate-spin" />
                        Screening in progress...
                      </>
                    ) : (
                      <>
                        <HiOutlineClipboardCheck className="w-4 h-4" />
                        Screen Candidates
                      </>
                    )}
                  </button>
                  <button
                    onClick={clearAll}
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-border bg-white text-foreground hover:bg-muted transition-all duration-200 disabled:opacity-40"
                  >
                    <HiOutlineTrash className="w-4 h-4" />
                    Clear All
                  </button>
                </div>
              </div>

              {/* Agent Status */}
              <AgentStatus activeAgentId={activeAgentId} loading={loading} />
            </aside>

            {/* Right Panel - Results */}
            <section className="flex-1 min-w-0 space-y-4">
              {/* Error State */}
              {error && !showSample && (
                <div className="backdrop-blur-md bg-red-50/80 border border-red-200/50 rounded-xl p-4 flex items-start gap-3 shadow-sm">
                  <HiOutlineExclamationCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-destructive">Screening Failed</p>
                    <p className="text-xs text-red-600/80 mt-0.5">{error}</p>
                  </div>
                  <button
                    onClick={handleScreen}
                    disabled={!canSubmit}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-red-200 rounded-lg text-destructive hover:bg-red-50 transition-colors"
                  >
                    <HiOutlineRefresh className="w-3.5 h-3.5" />
                    Retry
                  </button>
                </div>
              )}

              {/* Loading State */}
              {loading && !showSample && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 py-3">
                    <AiOutlineLoading3Quarters className="w-5 h-5 animate-spin text-primary" />
                    <p className="text-sm font-medium text-foreground">
                      Analyzing resumes and ranking candidates...
                    </p>
                  </div>
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="backdrop-blur-md bg-white/75 border border-white/[0.18] shadow-md rounded-xl p-5 animate-pulse">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-muted" />
                        <div className="flex-1 space-y-2.5">
                          <div className="flex justify-between">
                            <div className="h-5 w-36 bg-muted rounded" />
                            <div className="h-5 w-14 bg-muted rounded-full" />
                          </div>
                          <div className="h-2 w-full bg-muted rounded-full" />
                          <div className="flex gap-1.5">
                            <div className="h-5 w-16 bg-muted rounded" />
                            <div className="h-5 w-20 bg-muted rounded" />
                            <div className="h-5 w-14 bg-muted rounded" />
                          </div>
                          <div className="h-4 w-3/4 bg-muted rounded" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Empty State */}
              {!displayResult && !loading && !error && (
                <div className="flex items-center justify-center min-h-[60vh]">
                  <div className="text-center max-w-sm">
                    <div className="w-20 h-20 mx-auto mb-5 rounded-2xl bg-muted/50 flex items-center justify-center">
                      <HiOutlineDocumentSearch className="w-10 h-10 text-muted-foreground/40" />
                    </div>
                    <h2 className="text-lg font-semibold text-foreground tracking-tight mb-2">
                      Upload resumes and define job criteria to begin screening
                    </h2>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      AI will analyze, rank, and notify your team automatically
                    </p>
                  </div>
                </div>
              )}

              {/* Results State */}
              {displayResult && !loading && (
                <div className="space-y-4">
                  {/* Summary Bar */}
                  <div className="backdrop-blur-md bg-white/75 border border-white/[0.18] shadow-md rounded-xl p-5">
                    <div className="flex flex-wrap items-center gap-3 mb-3">
                      {displayResult.job_title && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary text-primary-foreground text-xs font-semibold rounded-full">
                          <HiOutlineBriefcase className="w-3.5 h-3.5" />
                          {displayResult.job_title}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-accent text-accent-foreground text-xs font-medium rounded-full">
                        <HiOutlineUserGroup className="w-3.5 h-3.5" />
                        {displayResult.total_candidates ?? 0} candidates
                      </span>
                      {displayResult.pipeline_status && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[hsl(173,58%,39%)]/10 text-[hsl(173,58%,39%)] text-xs font-medium rounded-full">
                          <HiOutlineStatusOnline className="w-3.5 h-3.5" />
                          {displayResult.pipeline_status}
                        </span>
                      )}
                    </div>
                    {displayResult.screening_summary && (
                      <div className="text-sm text-muted-foreground leading-relaxed">
                        {renderMarkdown(displayResult.screening_summary)}
                      </div>
                    )}
                  </div>

                  {/* Slack Banner */}
                  {displayResult.slack_notification?.notification_sent && showSlackBanner && (
                    <div className="bg-[hsl(173,58%,39%)]/10 border border-[hsl(173,58%,39%)]/20 rounded-xl px-4 py-3 flex items-center gap-3">
                      <HiOutlineCheckCircle className="w-5 h-5 text-[hsl(173,58%,39%)] flex-shrink-0" />
                      <p className="text-sm font-medium text-[hsl(173,58%,30%)] flex-1">
                        Top {displayResult.slack_notification.candidates_notified ?? 0} candidates sent to{' '}
                        <span className="font-semibold">{displayResult.slack_notification.channel_name ?? '#channel'}</span>
                      </p>
                      <button
                        onClick={() => setShowSlackBanner(false)}
                        className="p-1 rounded hover:bg-[hsl(173,58%,39%)]/20 text-[hsl(173,58%,39%)] transition-colors"
                      >
                        <HiOutlineX className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Candidate Cards */}
                  {Array.isArray(displayResult.ranked_candidates) && displayResult.ranked_candidates.length > 0 ? (
                    <div className="space-y-3">
                      {displayResult.ranked_candidates.map((candidate, idx) => (
                        <CandidateCard key={idx} candidate={candidate} />
                      ))}
                    </div>
                  ) : (
                    <div className="backdrop-blur-md bg-white/75 border border-white/[0.18] shadow-md rounded-xl p-8 text-center">
                      <HiOutlineDocumentSearch className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                      <p className="text-sm text-muted-foreground">No candidates found in the results.</p>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
