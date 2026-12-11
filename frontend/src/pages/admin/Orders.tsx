import { OrdersListView } from '@/components/RoleSharedViews'

export default function AdminOrders() {
  return <OrdersListView title="All Platform Orders" subtitle="End-to-end order audit log" allowStatusChange />
}
