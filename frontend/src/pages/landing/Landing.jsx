import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, CheckCircle2, Users, FolderKanban, BarChart3,
  Shield, ChevronRight, Clock, MessageSquare, Check, Star,
  Code2, Eye, Laptop, ArrowUpRight, Lock, Sparkles, Filter,
  Layers, Bell, AlertCircle, MessageCircle
} from "lucide-react";
import RevoraLogo from "../../components/RevoraLogo";

export default function Landing() {
  const [activeTab, setActiveTab] = useState("pipeline");
  const [activeRole, setActiveRole] = useState("admin");

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-600 selection:text-white">

      {/* ─── 1. Announcement Bar ────────────────────────────────────────── */}
      <div className="bg-slate-900 text-slate-300 px-4 py-2 text-xs font-medium text-center border-b border-slate-800 flex items-center justify-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-blue-600 text-white font-semibold text-[10px] tracking-wide">
          NEW
        </span>
        <span>Revora 2.0 is now live: Automatic progress sync & direct client chat</span>
        <Link to="/register" className="inline-flex items-center gap-0.5 text-blue-400 hover:text-blue-300 font-semibold underline underline-offset-2 ml-1">
          Explore now <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {/* ─── 2. Sticky Glass Navbar ────────────────────────────────────── */}
      <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Logo */}
          <Link to="/" className="group">
            <RevoraLogo size="md" />
          </Link>

          {/* Desktop Nav Links */}
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-blue-600 transition-colors">Features</a>
            <a href="#preview" className="hover:text-blue-600 transition-colors">Interactive Demo</a>
            <a href="#roles" className="hover:text-blue-600 transition-colors">Solutions</a>
            <a href="#reviews" className="hover:text-blue-600 transition-colors">Testimonials</a>
          </div>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-all shadow-sm hover:shadow-blue-500/20 active:scale-95"
            >
              Get started <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </nav>

      {/* ─── 3. Hero Section ────────────────────────────────────────────── */}
      <section className="relative pt-16 pb-20 sm:pt-24 sm:pb-28 overflow-hidden">
        {/* Subtle geometric dot pattern */}
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:24px_24px] opacity-40" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center">
          {/* Eyebrow Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold mb-6 animate-fade-in">
            <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
            Modern Agency & Client Delivery Operating System
          </div>

          {/* Main Headline */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold text-slate-900 tracking-tight leading-[1.08] mb-6">
            Deliver client projects with{" "}
            <span className="text-blue-600 inline-block">complete clarity.</span>
          </h1>

          {/* Subtitle */}
          <p className="max-w-2xl mx-auto text-base sm:text-xl text-slate-600 leading-relaxed mb-10">
            Revora gives software studios, agencies, and clients a single live workspace:
            real-time stage pipeline, milestone approvals, task boards, and direct management chat.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-14">
            <Link
              to="/register"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base px-7 py-3.5 rounded-xl transition-all shadow-md hover:shadow-blue-600/30 active:scale-95"
            >
              Start free workspace <ArrowRight className="h-5 w-5" />
            </Link>
            <a
              href="#preview"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-base px-7 py-3.5 rounded-xl border border-slate-200 shadow-sm transition-all"
            >
              Explore live preview
            </a>
          </div>

          {/* Trust proof */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-center gap-y-3 gap-x-8 text-xs font-semibold text-slate-500 uppercase tracking-wider font-mono">
            <span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-blue-600" /> Free to get started</span>
            <span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-blue-600" /> No credit card required</span>
            <span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-blue-600" /> Role-based permissions</span>
            <span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-blue-600" /> Real-time websocket chat</span>
          </div>
        </div>
      </section>

      {/* ─── 4. Interactive Live Product Preview ──────────────────────────── */}
      <section id="preview" className="max-w-6xl mx-auto px-4 sm:px-6 mb-28">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
          {/* Mockup macOS Window Titlebar */}
          <div className="bg-slate-900 px-4 py-3 flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-slate-700 inline-block" />
              <span className="h-3 w-3 rounded-full bg-slate-700 inline-block" />
              <span className="h-3 w-3 rounded-full bg-slate-700 inline-block" />
            </div>
            <div className="text-xs font-mono text-slate-400 font-medium">
              revora.workspace / mobile-banking-app / sprint-4
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-blue-600 text-white font-semibold">
              LIVE PREVIEW
            </span>
          </div>

          {/* Preview Navigation Tabs */}
          <div className="bg-slate-50 border-b border-slate-200 px-6 py-2.5 flex items-center gap-2 overflow-x-auto">
            {[
              { id: "pipeline", label: "Project Pipeline & Progress", icon: FolderKanban },
              { id: "chat",     label: "Real-Time Direct Chat",       icon: MessageSquare },
              { id: "kanban",   label: "Developer Task Board",        icon: CheckCircle2 },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all shrink-0 ${
                  activeTab === id
                    ? "bg-white text-blue-600 shadow-sm border border-slate-200"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Preview Body Canvas */}
          <div className="p-6 sm:p-8 bg-slate-50/50">
            {activeTab === "pipeline" && (
              <div className="space-y-6">
                {/* Project Header Card */}
                <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="font-bold text-xl text-slate-900">NextGen Mobile Banking App</h3>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        In Development
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Client: Apex FinTech Corp · 4 Developers Assigned · Target Live: Nov 15, 2026
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-mono font-bold text-slate-500 uppercase tracking-wider">Overall Completion</p>
                    <p className="text-2xl font-black text-blue-600">78%</p>
                  </div>
                </div>

                {/* Visual Pipeline Rail */}
                <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                  <p className="text-xs font-mono uppercase tracking-wider font-bold text-slate-500 mb-4">
                    Delivery Rail & Milestones
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                    {[
                      { stage: "Planning", done: true, current: false },
                      { stage: "Design", done: true, current: false },
                      { stage: "Development", done: false, current: true },
                      { stage: "Testing", done: false, current: false },
                      { stage: "Staging", done: false, current: false },
                      { stage: "Live", done: false, current: false },
                      { stage: "Completed", done: false, current: false },
                    ].map((s, idx) => (
                      <div
                        key={s.stage}
                        className={`p-3 rounded-lg border text-center transition-all ${
                          s.current
                            ? "bg-blue-600 text-white border-blue-600 shadow-sm font-bold"
                            : s.done
                            ? "bg-slate-100 text-slate-700 border-slate-200 font-semibold"
                            : "bg-slate-50 text-slate-400 border-slate-200 text-xs"
                        }`}
                      >
                        <p className="text-[10px] font-mono opacity-80 mb-0.5">0{idx + 1}</p>
                        <p className="text-xs">{s.stage}</p>
                        {s.done && <p className="text-[10px] mt-1 text-emerald-600 font-bold">✓ Complete</p>}
                        {s.current && <p className="text-[10px] mt-1 text-white font-bold animate-pulse">● Active</p>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "chat" && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden max-w-2xl mx-auto">
                {/* Chat Topbar */}
                <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-sm text-white">
                      A
                    </div>
                    <div>
                      <p className="font-semibold text-sm">Marcus Vance (Lead Admin)</p>
                      <p className="text-[11px] text-slate-400 flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 inline-block" /> Online · Real-time
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-slate-400 bg-slate-800 px-2 py-1 rounded">2-Way DM</span>
                </div>

                {/* Chat Messages */}
                <div className="p-4 space-y-3 bg-slate-50">
                  <div className="flex justify-start">
                    <div className="bg-white border border-slate-200 text-slate-900 text-xs p-3 rounded-2xl rounded-tl-none max-w-[80%] shadow-sm">
                      <p className="font-bold text-[11px] text-blue-600 mb-1">Marcus Vance · Admin</p>
                      Hi Jordan! The payment gateway sandbox has been connected. Could you review the transaction test cases?
                      <span className="block text-[10px] text-slate-400 mt-1 font-mono">10:14 AM</span>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <div className="bg-blue-600 text-white text-xs p-3 rounded-2xl rounded-tr-none max-w-[80%] shadow-sm">
                      <p className="font-bold text-[11px] text-blue-100 mb-1">You · Client</p>
                      Just tested the checkout on mobile Safari. Everything processed smoothly! Approving milestone 3 right now.
                      <span className="block text-[10px] text-blue-200 mt-1 font-mono">10:16 AM</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "kanban" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  {
                    lane: "To Do", count: 2,
                    tasks: [
                      { title: "Biometric login integration", dev: "Alex R.", prio: "High" },
                      { title: "Export monthly statement PDF", dev: "Sarah K.", prio: "Medium" },
                    ]
                  },
                  {
                    lane: "In Progress", count: 1,
                    tasks: [
                      { title: "Stripe webhook retry logic", dev: "Marcus V.", prio: "Urgent" },
                    ]
                  },
                  {
                    lane: "Completed", count: 3,
                    tasks: [
                      { title: "Authentication token refresh", dev: "Alex R.", prio: "High" },
                      { title: "Push notification handlers", dev: "Sarah K.", prio: "Low" },
                    ]
                  },
                ].map((col) => (
                  <div key={col.lane} className="bg-slate-100/70 border border-slate-200 rounded-xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span>{col.lane}</span>
                      <span className="px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200 text-[11px]">
                        {col.count}
                      </span>
                    </div>
                    {col.tasks.map((t) => (
                      <div key={t.title} className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm space-y-2">
                        <p className="text-xs font-semibold text-slate-900">{t.title}</p>
                        <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                          <span>👤 {t.dev}</span>
                          <span className={`font-bold px-1.5 py-0.5 rounded ${
                            t.prio === "Urgent" ? "bg-red-50 text-red-600" : "bg-blue-50 text-blue-600"
                          }`}>
                            {t.prio}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ─── 5. Core Features Bento Grid ─────────────────────────────────── */}
      <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 mb-28">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <p className="text-xs font-mono font-bold uppercase tracking-widest text-blue-600 mb-3">
            CAPABILITIES
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Built for speed, accuracy, and client confidence
          </h2>
          <p className="text-slate-600 text-sm sm:text-base mt-3">
            Say goodbye to messy spreadsheets, scattered email threads, and endless "what's the status?" messages.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Visual Pipeline */}
          <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-8 shadow-sm flex flex-col justify-between hover:border-blue-300 transition-all">
            <div>
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-5">
                <FolderKanban className="h-5 w-5" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Visual Project Pipeline</h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-lg mb-6">
                Move projects automatically from planning through design, development, and live release.
                Smart progress algorithms ensure completion percentages reflect actual task delivery.
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center gap-3">
              <span className="text-xs font-mono font-bold text-blue-600">STAGE 03:</span>
              <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full w-3/4" />
              </div>
              <span className="text-xs font-mono text-slate-600 font-semibold">75% Complete</span>
            </div>
          </div>

          {/* Card 2: 2-Way Direct Management Chat */}
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm flex flex-col justify-between hover:border-blue-300 transition-all">
            <div>
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-5">
                <MessageSquare className="h-5 w-5" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Direct Client Chat</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Instant 2-way real-time messaging between admins and clients. Upload attachments, leave notes, and get instant answers.
              </p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-800 font-medium">
              ⚡ Websocket powered · Instant sub-second delivery
            </div>
          </div>

          {/* Card 3: Milestone Approvals */}
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm hover:border-blue-300 transition-all">
            <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-5">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">One-Click Approvals</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Clients review screenshots, staging links, or release notes, then approve or request changes with a single click.
            </p>
          </div>

          {/* Card 4: Developer Workload */}
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm hover:border-blue-300 transition-all">
            <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-5">
              <Code2 className="h-5 w-5" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Focused Dev Workload</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Engineers see only what they need to build: assigned tickets, priority flags, deadline countdowns, and attachment specs.
            </p>
          </div>

          {/* Card 5: Role-Based Isolation */}
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm hover:border-blue-300 transition-all">
            <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-5">
              <Shield className="h-5 w-5" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Enterprise Role Guardrails</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Admins control project budgets and client rosters. Developers execute. Clients observe and approve.
            </p>
          </div>
        </div>
      </section>

      {/* ─── 6. Role-Based Experience Switcher ────────────────────────────── */}
      <section id="roles" className="max-w-6xl mx-auto px-4 sm:px-6 mb-28">
        <div className="bg-slate-900 text-white rounded-2xl p-8 sm:p-12 border border-slate-800">
          <div className="max-w-2xl mb-8">
            <p className="text-xs font-mono font-bold uppercase tracking-widest text-blue-400 mb-2">
              TAILORED WORKSPACES
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              One platform, three specialized experiences
            </h2>
          </div>

          {/* Role selector buttons */}
          <div className="flex flex-wrap gap-3 mb-8">
            {[
              { id: "admin", label: "Agency Admin" },
              { id: "developer", label: "Software Developer" },
              { id: "client", label: "Client Stakeholder" },
            ].map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setActiveRole(id)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeRole === id
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Role Description Card */}
          <div className="bg-slate-800/80 rounded-xl p-6 border border-slate-700 grid sm:grid-cols-2 gap-6 items-center">
            <div>
              <h3 className="text-lg font-bold text-white mb-2">
                {activeRole === "admin" && "Complete Operational Oversight"}
                {activeRole === "developer" && "Distraction-Free Engineering Execution"}
                {activeRole === "client" && "Transparent Milestone Visibility"}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed mb-4">
                {activeRole === "admin" && "Manage global project health, developer assignments, client invitations, milestone status, and DM threads from a single master dashboard."}
                {activeRole === "developer" && "Focus purely on active tickets, due dates, task status transitions, and attachments without having to manage client relationship logistics."}
                {activeRole === "client" && "Log in to view delivery timelines, test preview builds, approve milestone deliverables, and chat directly with lead project administrators."}
              </p>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-400 hover:text-blue-300"
              >
                Try the {activeRole} workflow <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="space-y-2.5 font-mono text-xs text-slate-300">
              {activeRole === "admin" && (
                <>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-700/80 flex items-center justify-between">
                    <span>👑 Global User & Team Management</span>
                    <span className="text-blue-400">Granted</span>
                  </div>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-700/80 flex items-center justify-between">
                    <span>📁 Project Creation & Assignment</span>
                    <span className="text-blue-400">Granted</span>
                  </div>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-700/80 flex items-center justify-between">
                    <span>💬 Direct Client DM Hub</span>
                    <span className="text-blue-400">Granted</span>
                  </div>
                </>
              )}
              {activeRole === "developer" && (
                <>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-700/80 flex items-center justify-between">
                    <span>⚡ My Assigned Tasks Board</span>
                    <span className="text-blue-400">Granted</span>
                  </div>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-700/80 flex items-center justify-between">
                    <span>📎 Attachment Upload & Preview</span>
                    <span className="text-blue-400">Granted</span>
                  </div>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-700/80 flex items-center justify-between">
                    <span>🎯 Project Progress Recalculator</span>
                    <span className="text-blue-400">Granted</span>
                  </div>
                </>
              )}
              {activeRole === "client" && (
                <>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-700/80 flex items-center justify-between">
                    <span>📊 Live Milestone & Stage Pipeline</span>
                    <span className="text-blue-400">Granted</span>
                  </div>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-700/80 flex items-center justify-between">
                    <span>✅ One-Click Deliverable Approval</span>
                    <span className="text-blue-400">Granted</span>
                  </div>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-700/80 flex items-center justify-between">
                    <span>💬 Two-Way Admin Messaging</span>
                    <span className="text-blue-400">Granted</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ─── 7. Testimonials / Social Proof ─────────────────────────────── */}
      <section id="reviews" className="max-w-6xl mx-auto px-4 sm:px-6 mb-28">
        <div className="text-center max-w-xl mx-auto mb-14">
          <p className="text-xs font-mono font-bold uppercase tracking-widest text-blue-600 mb-2">
            PROVEN RESULTS
          </p>
          <h2 className="text-3xl font-extrabold text-slate-900">
            Loved by development shops and enterprise clients
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              quote: "Revora replaced three different tools for us. Our clients stop emailing asking for updates because the visual pipeline gives them the exact live status.",
              name: "Elena Rostova",
              role: "Head of Engineering, StudioVector",
            },
            {
              quote: "The direct manager chat and deliverable approvals make our sprint signoffs 4x faster. No confusion, no dropped specs.",
              name: "David Kim",
              role: "VP of Product, CloudBridge",
            },
            {
              quote: "As a client, I finally feel like I have real visibility into what my contractors are building without having to schedule a status call every Tuesday.",
              name: "Sarah Montgomery",
              role: "Founder, Peak Commerce",
            },
          ].map((t) => (
            <div key={t.name} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex gap-1 text-blue-600">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="text-sm text-slate-700 leading-relaxed italic">
                  "{t.quote}"
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100 mt-5">
                <p className="font-bold text-sm text-slate-900">{t.name}</p>
                <p className="text-xs text-slate-500">{t.role}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── 8. Final CTA Card ──────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 mb-24">
        <div className="bg-slate-900 text-white rounded-3xl p-8 sm:p-14 text-center relative overflow-hidden shadow-xl border border-slate-800">
          <div className="max-w-2xl mx-auto relative z-10">
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight mb-4">
              Ready to ship projects with total transparency?
            </h2>
            <p className="text-slate-400 text-sm sm:text-base leading-relaxed mb-8">
              Join modern software teams delivering on time with Revora. Set up your workspace in under a minute.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/register"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base px-8 py-3.5 rounded-xl transition-all shadow-md active:scale-95"
              >
                Get started free <ArrowRight className="h-5 w-5" />
              </Link>
              <Link
                to="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-base px-8 py-3.5 rounded-xl border border-slate-700 transition-all"
              >
                Sign in to workspace
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 9. Minimalist Footer ────────────────────────────────────────── */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <RevoraLogo size="sm" showBadge={false} />
            <span className="text-slate-400">|</span>
            <span>© {new Date().getFullYear()} Revora. All rights reserved.</span>
          </div>

          <div className="flex items-center gap-6 font-medium">
            <a href="#features" className="hover:text-blue-600 transition-colors">Features</a>
            <a href="#preview" className="hover:text-blue-600 transition-colors">Interactive Demo</a>
            <Link to="/login" className="hover:text-blue-600 transition-colors">Client Portal</Link>
            <span className="inline-flex items-center gap-1.5 text-emerald-600 font-mono text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Systems 100% Operational
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
