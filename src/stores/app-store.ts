import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItem {
  variantId: string;
  productName: string;
  designCode: string;
  color: string;
  size: string;
  unitPrice: number;
  quantity: number;
  maxQuantity: number;
  imageUrl?: string;
}

interface CartStore {
  items: CartItem[];
  customerName: string;
  customerPhone: string;
  discount: number;
  paymentMethod: "CASH" | "MPESA" | "EQUITY_BANK";
  addItem: (item: CartItem) => void;
  removeItem: (variantId: string) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  setCustomer: (name: string, phone: string) => void;
  setDiscount: (discount: number) => void;
  setPaymentMethod: (method: "CASH" | "MPESA" | "EQUITY_BANK") => void;
  clearCart: () => void;
  subtotal: () => number;
  total: () => number;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      customerName: "",
      customerPhone: "",
      discount: 0,
      paymentMethod: "CASH",

      addItem: (item) =>
        set((state) => {
          const existing = state.items.find((i) => i.variantId === item.variantId);
          if (existing) {
            const newQty = Math.min(existing.quantity + item.quantity, item.maxQuantity);
            return {
              items: state.items.map((i) =>
                i.variantId === item.variantId ? { ...i, quantity: newQty } : i
              ),
            };
          }
          return { items: [...state.items, item] };
        }),

      removeItem: (variantId) =>
        set((state) => ({
          items: state.items.filter((i) => i.variantId !== variantId),
        })),

      updateQuantity: (variantId, quantity) =>
        set((state) => ({
          items: state.items.map((i) =>
            i.variantId === variantId
              ? { ...i, quantity: Math.min(Math.max(1, quantity), i.maxQuantity) }
              : i
          ),
        })),

      setCustomer: (name, phone) => set({ customerName: name, customerPhone: phone }),
      setDiscount: (discount) => set({ discount }),
      setPaymentMethod: (method) => set({ paymentMethod: method }),

      clearCart: () =>
        set({
          items: [],
          customerName: "",
          customerPhone: "",
          discount: 0,
          paymentMethod: "CASH",
        }),

      subtotal: () =>
        get().items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),

      total: () => Math.max(0, get().subtotal() - get().discount),
    }),
    { name: "pos-cart" }
  )
);

interface UIStore {
  sidebarOpen: boolean;
  searchOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSearch: () => void;
}

export const useUIStore = create<UIStore>((set) => ({
  sidebarOpen: false,
  searchOpen: false,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSearch: () => set((s) => ({ searchOpen: !s.searchOpen })),
}));
