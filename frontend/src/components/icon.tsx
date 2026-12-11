import React from "react"
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  DollarSign,
  Edit3,
  Facebook,
  IndianRupee,
  Info,
  Instagram,
  LayoutDashboard,
  Leaf,
  Linkedin,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquare,
  Package,
  Plus,
  Search,
  Send,
  Shield,
  ShoppingCart,
  Sprout,
  Star,
  Store,
  Trash2,
  Truck,
  Twitter,
  User,
  Users,
  Wheat,
  X,
} from "lucide-react"

export type IconName =
  | "sprout"
  | "arrow"
  | "search"
  | "pin"
  | "truck"
  | "leaf"
  | "wheat"
  | "users"
  | "chart"
  | "shield"
  | "box"
  | "seed"
  | "store"
  | "message-circle"
  | "message-square"
  | "bell"
  | "user"
  | "send"
  | "arrow-left"
  | "x"
  | "check"
  | "check-circle"
  | "chevron-down"
  | "chevron-up"
  | "chevron-left"
  | "chevron-right"
  | "twitter"
  | "facebook"
  | "instagram"
  | "linkedin"
  | "package"
  | "layout-dashboard"
  | "shopping-cart"
  | "dollar-sign"
  | "rupee-sign"
  | "info"
  | "plus"
  | "trash"
  | "edit"
  | "star"
  | "log-out"

const iconMap: Record<IconName, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  sprout: Sprout,
  arrow: ArrowRight,
  search: Search,
  pin: MapPin,
  truck: Truck,
  leaf: Leaf,
  wheat: Wheat,
  users: Users,
  chart: BarChart3,
  shield: Shield,
  box: Box,
  seed: Sprout,
  store: Store,
  "message-circle": MessageCircle,
  "message-square": MessageSquare,
  bell: Bell,
  user: User,
  send: Send,
  "arrow-left": ArrowLeft,
  x: X,
  check: Check,
  "check-circle": CheckCircle2,
  "chevron-down": ChevronDown,
  "chevron-up": ChevronUp,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  twitter: Twitter,
  facebook: Facebook,
  instagram: Instagram,
  linkedin: Linkedin,
  package: Package,
  "layout-dashboard": LayoutDashboard,
  "shopping-cart": ShoppingCart,
  "dollar-sign": DollarSign,
  "rupee-sign": IndianRupee,
  info: Info,
  plus: Plus,
  trash: Trash2,
  edit: Edit3,
  star: Star,
  "log-out": LogOut,
}

export interface IconProps {
  name: IconName
  className?: string
}

export function Icon({ name, className = "h-5 w-5" }: IconProps) {
  const Component = iconMap[name] || Sprout
  return <Component className={className} />
}
