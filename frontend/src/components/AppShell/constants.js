import { CheckCircle2, AlertCircle, Info, MessageSquare, ShieldAlert, Lock } from "lucide-react";

export const NOTIF_ICONS = {
  default:                     { Icon: Info,         color: "#2563EB", bg: "#EFF6FF" },
  task_assigned:               { Icon: CheckCircle2, color: "#2563EB", bg: "#EFF6FF" },
  feedback:                    { Icon: AlertCircle,  color: "#D97706", bg: "#FEF3C7" },
  client_message:              { Icon: MessageSquare,color: "#2563EB", bg: "#EFF6FF" },
  message:                     { Icon: MessageSquare,color: "#2563EB", bg: "#EFF6FF" },
  MESSAGE_REJECTED:            { Icon: ShieldAlert,  color: "#DC2626", bg: "#FEE2E2" },
  security_hold:               { Icon: Lock,         color: "#D97706", bg: "#FEF3C7" },
  security_approved:           { Icon: CheckCircle2, color: "#059669", bg: "#D1FAE5" },
  security_redaction_required: { Icon: AlertCircle,  color: "#4F46E5", bg: "#E0E7FF" },
  security_reupload_required:  { Icon: AlertCircle,  color: "#7C3AED", bg: "#EDE9FE" },
  security_alert:              { Icon: ShieldAlert,  color: "#DC2626", bg: "#FEE2E2" },
  security_overdue:            { Icon: ShieldAlert,  color: "#BE123C", bg: "#FFE4E6" },
  security_reminder:           { Icon: AlertCircle,  color: "#D97706", bg: "#FEF3C7" },
  security_escalated:          { Icon: ShieldAlert,  color: "#DC2626", bg: "#FEE2E2" },
};
