import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileBadge,
  FileText,
  FolderOpen,
  GraduationCap,
  Layers,
  LayoutDashboard,
  MonitorPlay,
  Music,
  Settings,
  TrendingUp,
  User,
  Users,
} from "lucide-react";

const ICON_MAP = {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  Layers,
  ClipboardCheck,
  Calendar,
  CreditCard,
  MonitorPlay,
  Award,
  BarChart3,
  Settings,
  CheckSquare,
  FileText,
  ClipboardList,
  FolderOpen,
  Music,
  TrendingUp,
  FileBadge,
  User,
  Bell,
} as const;

export function DashboardIcon({
  name,
  className = "h-4 w-4 shrink-0",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name as keyof typeof ICON_MAP] ?? LayoutDashboard;
  return <Icon className={className} aria-hidden="true" />;
}
