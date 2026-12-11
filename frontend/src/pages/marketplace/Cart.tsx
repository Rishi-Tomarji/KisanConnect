import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui'
import { Icon } from '@/components/icon'
import { useCart } from '@/contexts/CartContext'

export default function Cart() {
  const { items, subtotal, updateQuantity, removeItem } = useCart()
  const navigate = useNavigate()
  const deliveryFee = items.length > 0 ? 450 : 0

  if (items.length === 0) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <Icon name="shopping-cart" className="h-12 w-12 text-stone-400 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-stone-900">Your cart is empty</h1>
        <p className="mt-2 text-stone-600">Browse fresh farm produce in the marketplace to get started.</p>
        <Link to="/marketplace" className="btn-primary mt-6">
          Explore Marketplace
        </Link>
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-stone-900 mb-6">Shopping Cart</h1>
      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.productId} className="card p-4 flex flex-wrap items-center gap-4">
              <img src={item.image} alt={item.name} className="h-20 w-24 rounded-xl object-cover bg-stone-100" />
              <div className="flex-1 min-w-[160px]">
                <h3 className="font-semibold text-stone-900">{item.name}</h3>
                <p className="text-xs text-stone-500">{item.farmerName} · {item.farmLocation}</p>
                <p className="mt-1 text-sm font-bold text-primary-800">
                  ₹{item.price.toLocaleString('en-IN')} / {item.unit}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => updateQuantity(item.productId, item.quantity - 1)}>
                  -
                </Button>
                <span className="w-10 text-center text-sm font-semibold">{item.quantity}</span>
                <Button size="sm" variant="outline" onClick={() => updateQuantity(item.productId, item.quantity + 1)}>
                  +
                </Button>
              </div>
              <div className="text-right min-w-[100px]">
                <p className="font-bold text-stone-900">₹{(item.price * item.quantity).toLocaleString('en-IN')}</p>
                <button
                  type="button"
                  onClick={() => removeItem(item.productId)}
                  className="mt-1 text-xs text-red-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="card p-6 h-fit space-y-4">
          <h2 className="text-lg font-bold text-stone-900">Order Summary</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-stone-600">
              <span>Produce Subtotal</span>
              <span>₹{subtotal.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>GaadiConnect Delivery</span>
              <span>₹{deliveryFee.toLocaleString('en-IN')}</span>
            </div>
            <div className="border-t border-stone-200 pt-3 flex justify-between font-bold text-base text-stone-900">
              <span>Total</span>
              <span>₹{(subtotal + deliveryFee).toLocaleString('en-IN')}</span>
            </div>
          </div>
          <Button fullWidth onClick={() => navigate('/checkout')}>
            Proceed to Checkout <Icon name="arrow" className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
