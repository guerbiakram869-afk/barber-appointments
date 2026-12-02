export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED';
export type BarberMembershipStatus = 'PENDING' | 'APPROVED' | 'DECLINED';

export interface Service {
  id: string;
  barberId?: string;
  name: string;
  durationMinutes: number;
  price: number;
  isActive?: boolean;
}

export interface WorkingHours {
  id?: string;
  barberId?: string;
  weekday: number;
  startTime: string;
  endTime: string;
  isOff: boolean;
}

export interface ShopBarberItem {
  id: string;
  name: string;
  slug: string;
  phone: string;
  slotMinutes: number;
  _count: {
    services: number;
  };
}

export interface ShopBasic {
  id: string;
  name: string;
  slug: string;
  phone?: string | null;
  address?: string | null;
  locationUrl?: string | null;
  barbers?: ShopBarberItem[];
}

export interface BarberSummary {
  id: string;
  name: string;
  slug: string;
  slotMinutes?: number;
  services?: Service[];
}

export interface BarberMembership {
  id: string;
  status: BarberMembershipStatus;
  shop: ShopBasic;
}

export interface Barber {
  id: string;
  shopId?: string | null;
  name: string;
  email: string;
  phone: string;
  shopName: string;
  slug: string;
  slotMinutes: number;
  createdAt: string;
  shop?: ShopBasic | null;
  memberships?: BarberMembership[];
}

export interface ShopOwner {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
}

export interface OwnerShopMembership {
  id: string;
  status: BarberMembershipStatus;
  createdAt: string;
  barber: {
    id: string;
    name: string;
    email: string;
    phone: string;
    slug: string;
    slotMinutes: number;
    _count: {
      services: number;
    };
  };
}

export interface OwnerShop {
  id: string;
  name: string;
  slug: string;
  phone: string | null;
  address: string | null;
  locationUrl: string | null;
  createdAt: string;
  memberships: OwnerShopMembership[];
}

export interface ExternalBusySlot {
  id: string;
  start: string;
  end: string;
}

export interface OwnerBarberCalendar {
  shop: {
    id: string;
    name: string;
    slug: string;
  };
  barber: {
    id: string;
    name: string;
    phone: string;
    slug: string;
    slotMinutes: number;
  };
  workingHours: WorkingHours[];
  appointments: Appointment[];
  blockedSlots: BlockedSlot[];
  externalBusySlots: ExternalBusySlot[];
}

export interface PublicBarber {
  id: string;
  name: string;
  shopName: string;
  slug: string;
  phone: string;
  slotMinutes: number;
  shop?: (ShopBasic & { barbers?: BarberSummary[] }) | null;
  approvedShops?: ShopBasic[];
  services: Service[];
  workingHours: WorkingHours[];
}

export interface PublicShopBarber {
  id: string;
  name: string;
  slug: string;
  phone: string;
  slotMinutes: number;
  services: Service[];
  workingHours: WorkingHours[];
}

export interface PublicShop {
  id: string;
  name: string;
  slug: string;
  phone: string | null;
  address: string | null;
  locationUrl?: string | null;
  barbers: PublicShopBarber[];
}

export interface PublicShopSummary {
  id: string;
  name: string;
  slug: string;
  phone: string | null;
  address: string | null;
  locationUrl?: string | null;
  barbers: BarberSummary[];
}

export interface DayAvailability {
  date: string;
  weekday: number;
  isOff: boolean;
  availableCount: number;
}

export interface AvailableSlot {
  start: string;
  end: string;
  label: string;
}

export interface BlockedSlot {
  id: string;
  barberId: string;
  start: string;
  end: string;
  reason: string | null;
}

export interface Appointment {
  id: string;
  barberId: string;
  serviceId: string;
  clientName: string;
  clientPhone: string;
  start: string;
  end: string;
  status: AppointmentStatus;
  note: string | null;
  createdAt: string;
  service: Service;
  shop?: {
    id: string;
    name: string;
    slug: string;
  } | null;
}

export interface PublicAppointment {
  id: string;
  status: AppointmentStatus;
  start: string;
  end: string;
  clientName: string;
  note: string | null;
  createdAt: string;
  service: Service;
  shop?: ShopBasic | null;
  barber: {
    name: string;
    shopName: string;
    slug: string;
    phone: string;
    shop?: {
      address: string | null;
      locationUrl: string | null;
    } | null;
  };
}
