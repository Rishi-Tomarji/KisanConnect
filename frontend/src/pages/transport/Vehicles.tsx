import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PageHeader } from '@/components/DashboardParts'
import { Button, Input } from '@/components/ui'
import { api } from '@/services/api'

interface Vehicle {
  id: string
  vehicleType: string
  registrationNumber: string
  capacityKg: number
  ratePerKm: number
  baseLocation: string
}

export default function TransportVehicles() {
  const queryClient = useQueryClient()
  const [vehicleType, setVehicleType] = useState('Pickup Van (Bolero)')
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [capacityKg, setCapacityKg] = useState('1800')
  const [ratePerKm, setRatePerKm] = useState('25')
  const [baseLocation, setBaseLocation] = useState('Nashik, Maharashtra')

  const { data: vehicles = [] } = useQuery<Vehicle[]>({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const res = await api.get<{ data: Vehicle[] }>('/deliveries/vehicles')
      return res.data.data
    },
  })

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/deliveries/vehicles', {
        vehicleType,
        registrationNumber,
        capacityKg: Number(capacityKg),
        ratePerKm: Number(ratePerKm),
        baseLocation,
      })
      setRegistrationNumber('')
      toast.success('Vehicle added to fleet')
      await queryClient.invalidateQueries({ queryKey: ['vehicles'] })
    } catch {
      toast.error('Failed to add vehicle')
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 grid gap-8 lg:grid-cols-[1.3fr_1fr]">
      <div>
        <PageHeader title="My Fleet Vehicles" subtitle="Registered agricultural transport vehicles" />
        <div className="space-y-3">
          {vehicles.map((v) => (
            <div key={v.id} className="card p-4 flex items-center justify-between">
              <div>
                <p className="font-semibold text-stone-900">{v.vehicleType}</p>
                <p className="text-xs text-stone-500">{v.registrationNumber} · {v.baseLocation}</p>
              </div>
              <div className="text-right text-sm">
                <p className="font-bold text-primary-800">₹{v.ratePerKm}/km</p>
                <p className="text-xs text-stone-500">{v.capacityKg} kg</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={handleAdd} className="card p-6 space-y-4 h-fit">
        <h2 className="font-bold text-stone-900">Register New Vehicle</h2>
        <Input label="Vehicle Type" value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} required />
        <Input label="Registration Number" value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} placeholder="MH 15 AB 1234" required />
        <div className="grid gap-3 grid-cols-2">
          <Input label="Capacity (kg)" type="number" value={capacityKg} onChange={(e) => setCapacityKg(e.target.value)} required />
          <Input label="Rate (₹/km)" type="number" value={ratePerKm} onChange={(e) => setRatePerKm(e.target.value)} required />
        </div>
        <Input label="Base City" value={baseLocation} onChange={(e) => setBaseLocation(e.target.value)} required />
        <Button type="submit" fullWidth>Add Vehicle</Button>
      </form>
    </div>
  )
}
