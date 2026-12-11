import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '@/contexts/AuthContext'
import { Button, Input } from '@/components/ui'
import { Icon } from '@/components/icon'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'farmer' | 'consumer' | 'transport'>('farmer')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const user = await register({ name, email, password, role, phone })
      toast.success('Account created!')
      navigate(`/${user.role}/dashboard`)
    } catch {
      toast.error('Registration failed. Email may already exist or password < 6 chars.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-[80vh] bg-stone-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md card p-8 space-y-6">
        <div className="text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-100 text-primary-700">
            <Icon name="sprout" className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-stone-900">Join KisanConnect</h1>
          <p className="mt-1 text-sm text-stone-600">Create your farmer, buyer, or transport partner account.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input label="Email Address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input label="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." />
          <div>
            <label className="label">I am joining as</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'farmer' | 'consumer' | 'transport')}
              className="input"
            >
              <option value="farmer">Farmer / Grower</option>
              <option value="consumer">Buyer / Consumer</option>
              <option value="transport">Transport Partner (GaadiConnect)</option>
            </select>
          </div>
          <Input
            label="Password (min 6 chars)"
            type="password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button type="submit" fullWidth loading={submitting}>
            Create Account
          </Button>
        </form>

        <p className="text-center text-sm text-stone-600">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary-700 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
