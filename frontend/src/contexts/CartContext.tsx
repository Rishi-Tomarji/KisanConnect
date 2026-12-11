import React, { createContext, useContext, useState, useEffect } from 'react'

export interface CartEntry {
  productId: string
  name: string
  price: number
  unit: string
  quantity: number
  image: string
  farmerName: string
  farmLocation: string
}

interface CartContextType {
  items: CartEntry[]
  itemCount: number
  subtotal: number
  addItem: (item: Omit<CartEntry, 'quantity'>, quantity?: number) => void
  updateQuantity: (productId: string, quantity: number) => void
  removeItem: (productId: string) => void
  clearCart: () => void
}

const CartContext = createContext<CartContextType | undefined>(undefined)

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartEntry[]>(() => {
    try {
      const saved = localStorage.getItem('kisanconnect_cart')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem('kisanconnect_cart', JSON.stringify(items))
  }, [items])

  const addItem = (entry: Omit<CartEntry, 'quantity'>, quantity = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === entry.productId)
      if (existing) {
        return prev.map((i) =>
          i.productId === entry.productId ? { ...i, quantity: i.quantity + quantity } : i
        )
      }
      return [...prev, { ...entry, quantity }]
    })
  }

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(productId)
      return
    }
    setItems((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity } : i))
    )
  }

  const removeItem = (productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId))
  }

  const clearCart = () => setItems([])

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0)
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0)

  return (
    <CartContext.Provider
      value={{ items, itemCount, subtotal, addItem, updateQuantity, removeItem, clearCart }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
