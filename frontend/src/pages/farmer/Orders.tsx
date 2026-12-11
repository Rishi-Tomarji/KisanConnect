import { OrdersListView } from '@/components/RoleSharedViews'

export default function FarmerOrders() {
  return (
    <OrdersListView
      title="Incoming Produce Orders"
      subtitle="Dispatch confirmed orders and track delivery progress"
      allowStatusChange
    />
  )
}
