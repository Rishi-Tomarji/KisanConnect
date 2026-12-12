import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Button, Input } from '@/components/ui'
import { useCart } from '@/contexts/CartContext'
import { useAuth } from '@/contexts/AuthContext'
import { api } from '@/services/api'

export default function Checkout() {
  const { items, subtotal, clearCart } = useCart()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [address, setAddress] = useState('Plot 14, Market Yard, Gultekdi, Pune 411037')
  const [paymentMethod, setPaymentMethod] = useState('razorpay_upi')
  const [submitting, setSubmitting] = useState(false)

  const { data: gwConfig } = useQuery<{ gatewayConfigured: boolean; message: string }>({
    queryKey: ['payment-config'],
    queryFn: async () => {
      const res = await api.get<{ gatewayConfigured: boolean; message: string }>('/payments/config')
      return res.data
    },
  })

  if (items.length === 0) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-stone-900">Nothing to checkout</h1>
        <Button className="mt-4" onClick={() => navigate('/marketplace')}>
          Browse Marketplace
        </Button>
      </div>
    )
  }

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.post('/orders', {
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        deliveryAddress: address,
        paymentMethod,
      })
      clearCart()
      toast.success('Order placed successfully!')
      navigate(user?.role === 'farmer' ? '/farmer/orders' : '/consumer/orders')
    } catch {
      toast.error('Failed to place order')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      <h1 className="text-2xl font-bold text-stone-900 mb-6">Checkout</h1>
      <form onSubmit={handlePlaceOrder} className="card p-6 space-y-5">
        <Input
          label="Delivery Address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          required
        />

        <div>
          <label className="label">Payment Method</label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="input"
          >
            <option value="razorpay_upi">Razorpay UPI / QR</option>
            <option value="razorpay_card">Debit / Credit Card</option>
            <option value="cod">Cash on Delivery (COD)</option>
          </select>
          {gwConfig && paymentMethod !== 'cod' && (
            <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300">
              🔒 {gwConfig.message}
            </p>
          )}
        </div>

        <div className="rounded-xl bg-stone-50 p-4 text-sm space-y-1">
          {items.map((i) => (
            <div key={i.productId} className="flex justify-between text-stone-700">
              <span>{i.name} × {i.quantity} {i.unit}</span>
              <span>₹{(i.price * i.quantity).toLocaleString('en-IN')}</span>
            </div>
          ))}
          <div className="border-t border-stone-200 pt-2 mt-2 flex justify-between font-bold text-stone-900">
            <span>Total Payable (incl. ₹450 delivery)</span>
            <span>₹{(subtotal + 450).toLocaleString('en-IN')}</span>
          </div>
        </div>

        <Button type="submit" fullWidth loading={submitting}>
          Confirm & Place Order
        </Button>
      </form>
    </div>
  )
}
