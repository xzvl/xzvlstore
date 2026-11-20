"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { PRODUCTS as FALLBACK_PRODUCTS, type Product } from "@/lib/products";
import { supabaseClient } from "@/lib/supabase-client";
import { useCart } from "@/lib/cart-context";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BlockedBanner from "@/components/BlockedBanner";
import FlakerBanner from "@/components/FlakerBanner";
import PaymentMethodPicker from "@/components/PaymentMethodPicker";
import PaymentProofUpload, { type UploadedPaymentProof } from "@/components/PaymentProofUpload";
import { useSiteContent } from "@/components/SiteContentProvider";
import { activePaymentMethods } from "@/lib/site-content";
import { downPaymentPerUnit } from "@/lib/store-types";
import { stripHtml } from "@/lib/strip-html";
import { DELIVERY_METHODS, type DeliveryMethod } from "@/lib/shipping";
import { ProvinceCityFields, ShippingSummaryRow, useShippingQuote } from "@/components/AreaFields";

// ─── Types ────────────────────────────────────────────────────────────────────

type ProductRow = {
  id: string;
  productId: string;
  qty: number;
};

type ContactForm = {
  name: string;
  phone: string;
  email: string;
  facebook: string;
  /** Address line (house no., street). */
  address_1: string;
  barangay: string;
  state: string;
  /** J&T Express province id (from the province dropdown). */
  province_id: string;
  city: string;
  /** J&T Express city id (from the city dropdown). */
  city_id: string;
};

type AddressErrors = { address_1?: string; barangay?: string; state?: string; city?: string };

// ─── Helpers ─────────────────────────────────────────────────────────────────

const uid = () => Math.random().toString(36).slice(2, 9);

const inputClass = (hasError = false) =>
  `w-full bg-panel border ${hasError ? "border-primary" : "border-line"} text-fg font-mono text-[13px] px-4 py-3 focus:outline-none focus:border-primary transition-colors placeholder:text-accent/30`;

const labelClass =
  "block font-mono text-[11px] tracking-[0.15em] uppercase text-accent/70 mb-2";

// ─── Validators ──────────────────────────────────────────────────────────────

const validateEmail = (v: string) => {
  if (!v) return "Email is required.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "Enter a valid email address.";
  return "";
};

const validatePhone = (v: string) => {
  if (!v) return "Phone is required.";
  const digits = v.replace(/[\s\-().+]/g, "");
  if (!/^(09\d{9}|639\d{9})$/.test(digits)) return "Enter a valid PH mobile number (e.g. 09XX XXX XXXX).";
  return "";
};

const validateFacebook = (v: string) => {
  if (!v.trim()) return "Facebook link is required.";
  if (!/^(https?:\/\/)?(www\.)?(facebook|fb)\.com\/.+/i.test(v.trim())) return "Enter a valid Facebook profile link.";
  return "";
};

const sectionTitle = (tag: string, title: string) => (
  <div className="mb-6">
    <p className="font-mono text-[10px] tracking-[0.2em] text-primary mb-1">{tag}</p>
    <h2 className="font-inter font-bold text-[20px] text-fg uppercase">{title}</h2>
    <div className="mt-3 h-px bg-line/40" />
  </div>
);

// ─── Custom Product Dropdown ──────────────────────────────────────────────────

function ProductDropdown({
  value,
  onChange,
  onOpenChange,
  products,
  excludeIds = [],
}: {
  value: string;
  onChange: (productId: string) => void;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  excludeIds?: string[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = products.find((p) => p.id === value);
  const availableProducts = products.filter((p) => !excludeIds.includes(p.id));

  const toggle = (next: boolean) => {
    setOpen(next);
    onOpenChange(next);
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) toggle(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => toggle(!open)}
        className={`w-full flex items-start justify-between gap-2 bg-panel border text-left px-4 font-mono text-[13px] transition-colors cursor-pointer ${
          open ? "border-primary" : "border-line hover:border-accent/40"
        }`}
        style={{ paddingTop: "0.6rem", paddingBottom: "0.6rem" }}
      >
        <span className={selected ? "text-fg" : "text-accent/30"}>
          {selected ? selected.name : "Select product…"}
        </span>
        <span
          className={`material-symbols-outlined flex-shrink-0 text-[18px] mt-0.5 transition-transform duration-200 ${
            open ? "rotate-180 text-primary" : "text-accent/40"
          }`}
        >
          expand_more
        </span>
      </button>

      {open && (
        <div className="absolute top-full left-0 right-0 z-50 mt-px bg-panel border border-line max-h-[240px] overflow-y-auto shadow-xl shadow-black/60 rounded-2xl">
          {availableProducts.length === 0 ? (
            <div className="px-4 py-6 text-center font-mono text-[11px] text-accent/30">
              No more products available.
            </div>
          ) : (
            availableProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { onChange(p.id); toggle(false); }}
                className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors border-b border-line/20 ${
                  p.id === value
                    ? "bg-primary/10 text-primary"
                    : "text-fg hover:bg-panel"
                }`}
              >
                <span className="font-mono text-[12px] leading-tight">{p.name}</span>
                <span className="flex-shrink-0 font-mono text-[12px] text-accent/60">
                  ₱{(p.sale_price ?? p.price).toLocaleString()}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ─── Product Row Component ────────────────────────────────────────────────────

function ProductRowInput({
  row, index, onProductChange, onQtyChange, onRemove, canRemove, products, excludeIds, purchasedMap,
}: {
  row: ProductRow;
  index: number;
  onProductChange: (id: string, productId: string) => void;
  onQtyChange: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
  canRemove: boolean;
  products: Product[];
  excludeIds: string[];
  purchasedMap: Record<string, number>;
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const selectedProduct = products.find((p) => p.id === row.productId);
  const purchaseAllowance = selectedProduct?.max_purchase_enabled
    ? Math.max(0, (selectedProduct.max_purchase_limit ?? Infinity) - (purchasedMap[selectedProduct.id] ?? 0))
    : undefined;
  const capCandidates = [selectedProduct?.stock, purchaseAllowance].filter((n): n is number => n != null);
  const maxQty = capCandidates.length ? Math.min(...capCandidates) : undefined;

  function handleQtyChange(raw: string) {
    const v = raw.replace(/[^0-9]/g, "");
    const parsed = v === "" ? 0 : parseInt(v);
    const capped = maxQty != null ? Math.min(parsed, maxQty) : parsed;
    onQtyChange(row.id, capped);
  }

  function handleQtyBlur() {
    const min = Math.max(1, row.qty);
    const capped = maxQty != null ? Math.min(min, maxQty) : min;
    onQtyChange(row.id, capped);
  }

  const qtyInput = (
    <div className="w-24">
      <label className={labelClass}>
        Qty{maxQty != null && <span className="text-accent/40 normal-case tracking-normal ml-1">(max {maxQty})</span>}
      </label>
      <input
        type="text" inputMode="numeric" value={row.qty}
        onChange={(e) => handleQtyChange(e.target.value)}
        onBlur={handleQtyBlur}
        className={inputClass()}
      />
    </div>
  );

  return (
    <div className="glass-panel p-4 glitch-hover transition-all" style={{ position: "relative", zIndex: dropdownOpen ? 10 : undefined }}>
      {/* Mobile */}
      <div className="flex flex-col gap-3 sm:hidden">
        <div>
          <label className={labelClass}>
            <span className="text-primary/60 mr-2">{String(index + 1).padStart(2, "0")}</span>
            Product
          </label>
          <ProductDropdown value={row.productId} onChange={(id) => onProductChange(row.id, id)} onOpenChange={setDropdownOpen} products={products} excludeIds={excludeIds} />
        </div>
        <div className="flex items-end gap-3">
          {qtyInput}
          {canRemove && (
            <button type="button" onClick={() => onRemove(row.id)}
              className="flex-shrink-0 w-10 h-[46px] flex items-center justify-center border border-line/60 text-accent/40 hover:border-primary hover:text-primary transition-colors rounded-2xl">
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          )}
        </div>
      </div>

      {/* Desktop */}
      <div className="hidden sm:flex items-end gap-3">
        <div className="flex-shrink-0 font-mono text-[10px] text-primary/60 w-5 pt-6">{String(index + 1).padStart(2, "0")}</div>
        <div className="flex-1">
          <label className={labelClass}>Product</label>
          <ProductDropdown value={row.productId} onChange={(id) => onProductChange(row.id, id)} onOpenChange={setDropdownOpen} products={products} excludeIds={excludeIds} />
        </div>
        {qtyInput}
        {canRemove && (
          <button type="button" onClick={() => onRemove(row.id)}
            className="mb-0.5 flex-shrink-0 w-10 h-[46px] flex items-center justify-center border border-line/60 text-accent/40 hover:border-primary hover:text-primary transition-colors rounded-2xl">
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Order Summary ────────────────────────────────────────────────────────────

const requiredDownPayment = (rows: ProductRow[], products: Product[]) =>
  rows.reduce((sum, row) => {
    const p = products.find((x) => x.id === row.productId);
    return sum + (p ? downPaymentPerUnit(p) * row.qty : 0);
  }, 0);

function OrderSummary({ rows, onProductClick, products, deliveryPicker, shippingRow, shippingFee }: {
  rows: ProductRow[];
  onProductClick: (product: Product, qty: number) => void;
  products: Product[];
  /** Delivery option, shown below the product items. */
  deliveryPicker: React.ReactNode;
  shippingRow: React.ReactNode;
  /** null = not known yet (TBA). */
  shippingFee: number | null;
}) {
  const filledRows = rows.filter((r) => r.productId);
  if (filledRows.length === 0) return null;

  const estimatedTotal = filledRows.reduce((sum, row) => {
    const p = products.find((p) => p.id === row.productId);
    return sum + (p ? (p.sale_price ?? p.price) * row.qty : 0);
  }, 0);
  const downPaymentTotal = requiredDownPayment(rows, products);

  return (
    <div className="space-y-3">
      {filledRows.map((row) => {
        const p = products.find((x) => x.id === row.productId)!;
        const unitPrice = p.sale_price ?? p.price;
        return (
          <div key={row.id} className="glass-panel overflow-hidden">
            <div onClick={() => onProductClick(p, row.qty)}
              className="flex items-center gap-4 p-4 cursor-pointer hover:border-primary transition-colors">
              <div className="flex-shrink-0 w-[60px] h-[60px] relative border border-line/30 overflow-hidden rounded-2xl">
                <Image src={p.image} alt={p.name} fill sizes="60px" className="object-cover" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-inter font-bold text-[14px] text-fg leading-tight">
                  {p.name}<span className="text-accent/60 font-normal"> × {row.qty}</span>
                </p>
                <p className="font-mono text-[11px] text-accent/50 mt-0.5">₱{unitPrice.toLocaleString()} each</p>
                {downPaymentPerUnit(p) > 0 && (
                  <p className="font-mono text-[10px] text-orange-400/80 mt-0.5">
                    Down payment ₱{downPaymentPerUnit(p).toLocaleString()} each
                  </p>
                )}
              </div>
              <div className="flex-shrink-0 text-right">
                <p className="font-mono text-[13px] text-primary font-bold">₱{(unitPrice * row.qty).toLocaleString()}</p>
                <p className="font-mono text-[10px] text-accent/40">subtotal</p>
              </div>
            </div>
            {p.pre_order_note && (
              <div className="border-t border-line/30 bg-orange-400/5 px-4 py-3">
                <p className="font-mono text-[10px] tracking-widest uppercase text-orange-400/70 mb-1.5">Pre-Order Note</p>
                <div
                  className="font-mono text-[12px] text-accent/70 leading-relaxed prose-invert [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_a]:text-primary [&_strong]:text-fg [&_p]:mb-1"
                  dangerouslySetInnerHTML={{ __html: p.pre_order_note }}
                />
              </div>
            )}
          </div>
        );
      })}

      <div className="pt-2">{deliveryPicker}</div>

      <div className="border border-line/40 p-4 space-y-3 mt-2 rounded-2xl">
        {shippingRow}
        <div className="h-px bg-line/30" />
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono text-[12px] tracking-widest text-fg uppercase">
              {shippingFee == null ? "Estimated Total" : "Total"}
            </span>
            {shippingFee == null && (
              <p className="font-mono text-[10px] text-accent/40 mt-0.5">Shipping fee not yet included</p>
            )}
          </div>
          <span className="font-inter font-black text-[22px] text-primary">
            ₱{(estimatedTotal + (shippingFee ?? 0)).toLocaleString()}
          </span>
        </div>
        {downPaymentTotal > 0 && (
          <>
            <div className="h-px bg-line/30" />
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-[12px] tracking-widest text-orange-400 uppercase">Down Payment Due Now</span>
                <p className="font-mono text-[10px] text-accent/40 mt-0.5">Deducted from your total — remaining balance paid on release</p>
              </div>
              <span className="font-inter font-black text-[22px] text-orange-400">₱{downPaymentTotal.toLocaleString()}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Product Detail Modal ─────────────────────────────────────────────────────

function ProductDetailModal({ product, qty, onClose }: { product: Product; qty: number; onClose: () => void }) {
  const unitPrice = product.sale_price ?? product.price;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center px-4 py-8 bg-background/90 backdrop-blur-xl"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="glass-panel w-full max-w-2xl overflow-hidden animate-fade-up flex flex-col">
        <div className="sm:hidden sticky top-0 bg-surface-container-lowest/95 backdrop-blur-sm border-b border-outline-variant/30 px-6 py-4 flex items-center justify-between z-10">
          <h3 className="font-inter font-bold text-[16px] text-fg">Product Details</h3>
          <button onClick={onClose} className="text-accent/40 hover:text-primary transition-colors">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Mobile */}
          <div className="sm:hidden p-6 space-y-6">
            <div className="w-full aspect-square relative border border-line/30 overflow-hidden rounded-2xl">
              <Image src={product.image} alt={product.name} fill sizes="calc(100vw - 48px)" className="object-cover" />
            </div>
            <div className="space-y-4">
              <div>
                <p className="font-mono text-[10px] text-accent/50 uppercase tracking-widest mb-1">Product Name</p>
                <p className="font-inter font-bold text-[18px] text-fg">{product.name}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="font-mono text-[10px] text-accent/50 uppercase tracking-widest mb-1">Quantity</p>
                  <p className="font-inter text-[20px] font-bold text-primary">{qty}</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] text-accent/50 uppercase tracking-widest mb-1">Unit Price</p>
                  <p className="font-inter text-[16px] font-bold text-fg">₱{unitPrice.toLocaleString()}</p>
                </div>
              </div>
              <div className="border-t border-line/30 pt-4">
                <p className="font-mono text-[10px] text-accent/50 uppercase tracking-widest mb-2">Subtotal</p>
                <p className="font-inter text-[24px] font-black text-primary">₱{(unitPrice * qty).toLocaleString()}</p>
              </div>
            </div>
          </div>

          {/* Desktop */}
          <div className="hidden sm:grid grid-cols-2 gap-8 p-8 h-full">
            <div className="flex items-center justify-center">
              <div className="w-full aspect-square relative border border-line/30 overflow-hidden rounded-2xl">
                <Image src={product.image} alt={product.name} fill sizes="400px" className="object-cover" />
              </div>
            </div>
            <div className="flex flex-col justify-between">
              <div className="space-y-6">
                <div>
                  <p className="font-mono text-[10px] text-accent/50 uppercase tracking-widest mb-2">Product Name</p>
                  <p className="font-inter font-bold text-[22px] text-fg">{product.name}</p>
                </div>
                <div className="space-y-4">
                  <div>
                    <p className="font-mono text-[10px] text-accent/50 uppercase tracking-widest mb-1">Quantity</p>
                    <p className="font-inter text-[24px] font-bold text-primary">{qty}</p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] text-accent/50 uppercase tracking-widest mb-1">Unit Price</p>
                    <p className="font-inter text-[18px] font-bold text-fg">₱{unitPrice.toLocaleString()}</p>
                  </div>
                </div>
              </div>
              <div className="border-t border-line/30 pt-6">
                <p className="font-mono text-[10px] text-accent/50 uppercase tracking-widest mb-2">Subtotal</p>
                <p className="font-inter text-[28px] font-black text-primary">₱{(unitPrice * qty).toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-line/30 bg-surface-container-lowest/95 backdrop-blur-sm px-6 py-4">
          <button onClick={onClose} className="w-full px-6 py-3 rounded-full bg-primary text-white font-mono text-[12px] tracking-widest uppercase hover:brightness-110 active:scale-95 transition-all">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type ProfileAddresses = {
  billing_address_1: string; billing_address_2: string; billing_city: string;
  billing_state: string; billing_postcode: string; billing_region: string;
  shipping_address_1: string; shipping_address_2: string; shipping_city: string;
  shipping_state: string; shipping_postcode: string; shipping_region: string;
};

export default function PreOrderPage() {
  const { isBlocked, isFlaker } = useCart();
  const [products, setProducts] = useState<Product[]>(FALLBACK_PRODUCTS);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [autoFilled, setAutoFilled] = useState(false);
  const [profileAddresses, setProfileAddresses] = useState<ProfileAddresses | null>(null);
  // Logged-in customers with no saved billing/shipping address can save this one.
  const [canSaveAddress, setCanSaveAddress] = useState(false);
  const [saveToProfile, setSaveToProfile] = useState(true);
  const [purchasedMap, setPurchasedMap] = useState<Record<string, number>>({});

  const [contact, setContact] = useState<ContactForm>({
    name: "", phone: "", email: "", facebook: "",
    address_1: "", barangay: "", state: "", province_id: "", city: "", city_id: "",
  });
  const [delivery, setDelivery] = useState<DeliveryMethod>("jnt");
  const [addressErrors, setAddressErrors] = useState<AddressErrors>({});
  const [rows, setRows] = useState<ProductRow[]>([{ id: uid(), productId: "", qty: 1 }]);
  const [selectedProductDetail, setSelectedProductDetail] = useState<{ product: Product; qty: number } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ phone?: string; email?: string; facebook?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedProducts, setSubmittedProducts] = useState<Product[]>([]);
  const [submittedDownPayment, setSubmittedDownPayment] = useState(0);
  const [submittedVerified, setSubmittedVerified] = useState(false);
  const [submittedUnpaid, setSubmittedUnpaid] = useState(false);
  const [error, setError] = useState("");
  const [proof, setProof] = useState<UploadedPaymentProof | null>(null);
  const [proofError, setProofError] = useState("");

  // Only the default payment method is offered for pre-order payments (falls
  // back to the first enabled one if the default is disabled).
  const siteContent = useSiteContent();
  const selectedPaymentMethod = activePaymentMethods(siteContent.payment)[0] ?? null;

  useEffect(() => {
    // Fetch products
    fetch("/api/products?preOrder=true")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setProducts(data);
          // Auto-select product from ?product=ID query param
          const params = new URLSearchParams(window.location.search);
          const productParam = params.get("product");
          if (productParam) {
            const match = data.find((p: Product) => (p.slug ?? p.id) === productParam);
            if (match) setRows([{ id: uid(), productId: match.id, qty: 1 }]);
          }
        }
      })
      .catch(() => {});

    // Check auth and auto-fill
    supabaseClient.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const { user, access_token } = data.session;
      setUserEmail(user.email ?? null);
      setUserId(user.id);

      const res = await fetch("/api/account/profile", {
        headers: { Authorization: `Bearer ${access_token}` },
      });
      if (!res.ok) {
        // profile not yet created — at least fill email
        setContact(prev => ({ ...prev, email: user.email ?? "" }));
        setCanSaveAddress(true);
        return;
      }
      const profile = await res.json();
      const name = [profile.first_name, profile.last_name].filter(Boolean).join(" ");
      // Province/city ids are matched from these names once the J&T lists load.
      setContact({
        name: name || "",
        email: user.email ?? "",
        phone: profile.billing_phone || "",
        facebook: profile.facebook_url || "",
        address_1: profile.billing_address_1 || "",
        barangay: profile.billing_address_2 || "",
        state: profile.billing_state || "",
        province_id: "",
        city: profile.billing_city || "",
        city_id: "",
      });
      setProfileAddresses({
        billing_address_1: profile.billing_address_1 || "",
        billing_address_2: profile.billing_address_2 || "",
        billing_city: profile.billing_city || "",
        billing_state: profile.billing_state || "",
        billing_postcode: profile.billing_postcode || "",
        billing_region: profile.billing_region || "Philippines",
        shipping_address_1: profile.shipping_address_1 || "",
        shipping_address_2: profile.shipping_address_2 || "",
        shipping_city: profile.shipping_city || "",
        shipping_state: profile.shipping_state || "",
        shipping_postcode: profile.shipping_postcode || "",
        shipping_region: profile.shipping_region || "Philippines",
      });
      setCanSaveAddress(!profile.billing_address_1 && !profile.shipping_address_1);
      setAutoFilled(true);
    });
  }, []);

  // Fold in what this customer has already purchased (rolling purchase-limit
  // window) for any pre-order product that has a max purchase limit enabled.
  useEffect(() => {
    if (!userId) return;
    const limitedIds = products.filter((p) => p.max_purchase_enabled).map((p) => p.id);
    if (limitedIds.length === 0) return;
    let cancelled = false;
    (async () => {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (!session) return;
      try {
        const res = await fetch(`/api/products/status?ids=${limitedIds.join(",")}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (!res.ok) return;
        const data: { id: string; purchased_in_window: number }[] = await res.json();
        if (cancelled) return;
        const map: Record<string, number> = {};
        for (const p of data) map[p.id] = p.purchased_in_window ?? 0;
        setPurchasedMap(map);
      } catch {}
    })();
    return () => { cancelled = true; };
  }, [userId, products]);

  // Only show products with pre_order flag active
  const preOrderProducts = products.filter((p) => p.pre_order === true);
  const downPaymentDue = requiredDownPayment(rows, preOrderProducts);
  const orderTotal = rows.reduce((sum, r) => {
    const p = preOrderProducts.find((x) => x.id === r.productId);
    return sum + (p ? (p.sale_price ?? p.price) * r.qty : 0);
  }, 0);
  const isJnt = delivery === "jnt";
  const shippingQuote = useShippingQuote({
    enabled: isJnt,
    provinceId: contact.province_id,
    cityId: contact.city_id,
    items: rows.filter((r) => r.productId && r.qty > 0).map((r) => ({ product_id: r.productId, qty: r.qty })),
    goodsValue: orderTotal,
  });
  const shippingFee = isJnt ? shippingQuote.quote?.fee ?? null : 0;
  // The Payment section (and the proof it asks for) only shows when a product
  // requires a down payment, so this only ever needs to equal that down payment.
  const amountDue = downPaymentDue;

  const setContact$ = (field: keyof ContactForm, value: string) =>
    setContact((prev) => ({ ...prev, [field]: value }));

  const blurPhone = () => setFieldErrors((p) => ({ ...p, phone: validatePhone(contact.phone) }));
  const blurEmail = () => setFieldErrors((p) => ({ ...p, email: validateEmail(contact.email) }));
  const blurFacebook = () => setFieldErrors((p) => ({ ...p, facebook: validateFacebook(contact.facebook) }));

  const addRow = () => setRows((prev) => [...prev, { id: uid(), productId: "", qty: 1 }]);
  const updateProductId = (id: string, productId: string) => setRows((prev) => prev.map((r) => r.id === id ? { ...r, productId } : r));
  const updateQty = (id: string, qty: number) => setRows((prev) => prev.map((r) => r.id === id ? { ...r, qty } : r));
  const removeRow = (id: string) => setRows((prev) => prev.filter((r) => r.id !== id));

  // Best effort — the order is already placed, so a failed save is ignored.
  const saveAddressToProfile = async (address: { address_1: string; address_2: string; city: string; state: string; postcode: string; region: string }) => {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (!session) return;
    const phone = contact.phone.trim();
    await fetch("/api/account/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({
        facebook_url: contact.facebook.trim(),
        ...Object.fromEntries((["billing", "shipping"] as const).flatMap((k) => [
          [`${k}_address_1`, address.address_1], [`${k}_address_2`, address.address_2],
          [`${k}_city`, address.city], [`${k}_state`, address.state],
          [`${k}_postcode`, address.postcode], [`${k}_region`, address.region], [`${k}_phone`, phone],
        ])),
      }),
    }).catch(() => {});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBlocked || isFlaker) return;
    const phoneErr = validatePhone(contact.phone);
    const emailErr = validateEmail(contact.email);
    const facebookErr = validateFacebook(contact.facebook);
    if (phoneErr || emailErr || facebookErr) { setFieldErrors({ phone: phoneErr, email: emailErr, facebook: facebookErr }); return; }

    {
      const addrErr: AddressErrors = {};
      if (!contact.address_1.trim()) addrErr.address_1 = "Address line is required.";
      if (!contact.barangay.trim()) addrErr.barangay = "Barangay is required.";
      if (!contact.state.trim()) addrErr.state = "Province is required.";
      else if (!contact.province_id) addrErr.state = "Pick your province from the list.";
      if (!contact.city.trim()) addrErr.city = "City / municipality is required.";
      else if (!contact.city_id) addrErr.city = "Pick your city / municipality from the list.";
      setAddressErrors(addrErr);
      if (Object.keys(addrErr).length) { setError("Please complete your address."); return; }
    }

    const filledRows = rows.filter((r) => r.productId);
    if (filledRows.length === 0) { setError("Please select at least one product."); return; }
    setError("");
    setSubmitting(true);
    try {
      const orderItems = filledRows.map((r) => {
        const p = preOrderProducts.find((p) => p.id === r.productId)!;
        const price = p.sale_price ?? p.price;
        return { product_id: p.id, product: p.name, qty: r.qty, unit_price: price, subtotal: price * r.qty };
      });
      const estimatedTotal = orderItems.reduce((s, i) => s + i.subtotal, 0);
      const address = {
        address_1: contact.address_1.trim(),
        address_2: contact.barangay.trim(),
        city: contact.city.trim(),
        city_id: contact.city_id,
        state: contact.state.trim(),
        province_id: contact.province_id,
        postcode: profileAddresses?.billing_postcode ?? "",
        region: "Philippines",
      };
      // Pickup orders may have no address at all.
      const location = [address.city, address.state].filter(Boolean).join(", ") || DELIVERY_METHODS.pickup;
      const res = await fetch("/api/pre-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: contact.name, phone: contact.phone, email: contact.email, facebook: contact.facebook, location,
          items: orderItems, estimatedTotal, billing: address, shipping: address, order_type: "pre-order", customer_id: userId,
          delivery_method: delivery,
          shipping_name: contact.name.trim(),
          shipping_fee: shippingFee,
          payment_method: selectedPaymentMethod?.company,
          payment_proof_url: proof?.url,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to submit order.");
      if (canSaveAddress && saveToProfile) await saveAddressToProfile(address);
      setSubmittedProducts(filledRows.map((r) => preOrderProducts.find((p) => p.id === r.productId)!));
      setSubmittedDownPayment(downPaymentDue);
      setSubmittedVerified(!!data.verified);
      setSubmittedUnpaid(!proof);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <>
        <Header />
        <main className="min-h-screen bg-canvas cyber-grid flex flex-col items-center justify-center px-4">
          <div className="glass-panel max-w-md w-full p-10 flex flex-col items-center text-center gap-6 animate-fade-up">
            <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center">
              <span className="material-symbols-outlined text-primary text-[32px]">check_circle</span>
            </div>
            <div className="w-full">
              <p className="font-mono text-[11px] tracking-widest text-primary mb-2">ORDER_RECEIVED</p>
              <h2 className="font-inter font-black text-[28px] uppercase text-fg">Pre-Order Sent!</h2>
              <p className="font-mono text-[13px] text-accent/60 mt-3 leading-relaxed">
                We received your pre-order, {contact.name}. We&apos;ll reach out to you via{" "}
                <span className="text-primary">{contact.email || contact.phone}</span> to confirm the details.
              </p>
            </div>

            {submittedDownPayment === 0 ? (
              <div className="w-full border border-purple-400/40 bg-purple-400/5 px-4 py-4 text-left space-y-2 rounded-2xl">
                <p className="flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase text-purple-400">
                  <span className="material-symbols-outlined text-[16px]">event_available</span>
                  Reservation Confirmed
                </p>
                <p className="font-mono text-[12px] text-accent/70 leading-relaxed">
                  No payment is needed right now — we&apos;ll reach out when it&apos;s time to pay.
                </p>
              </div>
            ) : submittedVerified ? (
              <div className="w-full border border-green-400/40 bg-green-400/5 px-4 py-4 text-left space-y-2 rounded-2xl">
                <p className="flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase text-green-400">
                  <span className="material-symbols-outlined text-[16px]">verified</span>
                  Payment Verified
                </p>
                <p className="font-mono text-[12px] text-accent/70 leading-relaxed">
                  Your down payment was verified and your pre-order is confirmed.
                </p>
              </div>
            ) : submittedUnpaid ? (
              <div className="w-full border border-orange-400/40 bg-orange-400/5 px-4 py-4 text-left space-y-2 rounded-2xl">
                <p className="flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase text-orange-400">
                  <span className="material-symbols-outlined text-[16px]">pending</span>
                  On Hold — Awaiting Payment
                </p>
                <p className="font-mono text-[12px] text-accent/70 leading-relaxed">
                  Your pre-order is placed but on hold until we receive your payment. Send your proof of payment to our
                  Facebook page{" "}
                  <a href="https://www.facebook.com/xzviel" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    facebook.com/xzviel
                  </a>{" "}
                  to confirm it.
                </p>
              </div>
            ) : (
              <div className="w-full border border-orange-400/40 bg-orange-400/5 px-4 py-4 text-left space-y-2 rounded-2xl">
                <p className="flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase text-orange-400">
                  <span className="material-symbols-outlined text-[16px]">pending</span>
                  On Hold — Reviewing Payment
                </p>
                <p className="font-mono text-[12px] text-accent/70 leading-relaxed">
                  We couldn&apos;t automatically verify your proof of payment, so your pre-order is on hold until we
                  check it. If anything&apos;s wrong we&apos;ll message you, or reach us at{" "}
                  <a href="https://www.facebook.com/xzviel" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    facebook.com/xzviel
                  </a>.
                </p>
              </div>
            )}

            {/* Per-product pre-order notes */}
            {submittedProducts.some((p) => p.pre_order_note) && (
              <div className="w-full space-y-3">
                {submittedProducts.filter((p) => p.pre_order_note).map((p) => (
                  <div key={p.id} className="border border-orange-400/30 bg-orange-400/5 px-4 py-3 text-left rounded-2xl">
                    <p className="font-mono text-[10px] tracking-widest uppercase text-orange-400/70 mb-1">{p.name}</p>
                    <div
                      className="font-mono text-[12px] text-accent/70 leading-relaxed [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_a]:text-primary [&_strong]:text-fg [&_p]:mb-1"
                      dangerouslySetInnerHTML={{ __html: p.pre_order_note! }}
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 w-full">
              <Link href="/" className="flex-1 px-6 py-3 rounded-full bg-primary text-white font-mono text-[12px] tracking-widest uppercase hover:brightness-110 transition-all text-center">
                Back to Home
              </Link>
              {userEmail && (
                <Link href="/account" className="flex-1 px-6 py-3 border border-line text-accent/60 font-mono text-[12px] tracking-widest uppercase hover:border-primary hover:text-primary transition-all text-center rounded-2xl">
                  View Orders
                </Link>
              )}
            </div>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="min-h-screen bg-canvas cyber-grid pb-24">
      <div className="max-w-3xl mx-auto px-4 md:px-8 pt-14">
        {/* Page title */}
        <div className="mb-12 animate-fade-up">
          <p className="font-mono text-[11px] tracking-[0.2em] text-primary mb-2">XZVL_STORE // PRE_ORDER</p>
          <h1 className="font-inter font-black text-[40px] md:text-[56px] uppercase leading-none text-fg">
            Pre-Order<br /><span className="text-primary italic">Form</span>
          </h1>
        </div>

        <BlockedBanner />
        <FlakerBanner />

        {/* Auth banner */}
        {!userEmail ? (
          <div className="mb-10 border border-line/40 bg-panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up rounded-2xl">
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-primary text-[22px] flex-shrink-0 mt-0.5">account_circle</span>
              <div>
                <p className="font-mono text-[12px] text-fg tracking-wide mb-1">Have an account?</p>
                <div className="flex flex-col gap-1">
                  <p className="font-mono text-[10px] text-accent/50 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[11px] text-primary/60">receipt_long</span>
                    Track your orders in one place
                  </p>
                  <p className="font-mono text-[10px] text-accent/50 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[11px] text-primary/60">edit_note</span>
                    Auto-fill this form from your saved info
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 flex-shrink-0">
              <Link href={`/auth/login?redirect=/pre-order`} className="px-4 py-2 border border-primary text-primary font-mono text-[11px] tracking-widest uppercase hover:bg-primary/10 transition-colors rounded-2xl">
                Sign In
              </Link>
              <Link href={`/auth/signup?redirect=/pre-order`} className="font-mono text-[11px] text-accent/50 hover:text-primary transition-colors">
                Create Account
              </Link>
            </div>
          </div>
        ) : (
          <div className="mb-10 border border-line/40 bg-panel px-5 py-4 flex items-center justify-between gap-4 animate-fade-up rounded-2xl">
            <div className="flex items-center gap-3">
              <span className={`material-symbols-outlined text-[18px] ${autoFilled ? "text-green-400" : "text-primary"}`}>
                {autoFilled ? "check_circle" : "account_circle"}
              </span>
              <div>
                <p className="font-mono text-[11px] text-fg">
                  {autoFilled ? "Form auto-filled from your account" : "Signed in"}
                </p>
                <p className="font-mono text-[10px] text-accent/40 mt-0.5">{userEmail}</p>
              </div>
            </div>
            <Link href="/account" className="font-mono text-[10px] text-accent/40 hover:text-primary transition-colors flex items-center gap-1">
              <span className="material-symbols-outlined text-[13px]">open_in_new</span>
              My Account
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-12">
          {/* ── Contact Info ── */}
          <section className="animate-fade-up" style={{ animationDelay: "80ms" }}>
            {sectionTitle("SECTION_01", "Contact Information")}
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className={labelClass}>Name <span className="text-primary">*</span></label>
                  <input type="text" required placeholder="Juan dela Cruz" value={contact.name}
                    onChange={(e) => setContact$("name", e.target.value)} className={inputClass()} />
                </div>
                <div>
                  <label className={labelClass}>Facebook Link <span className="text-primary">*</span></label>
                  <input type="url" required placeholder="https://facebook.com/username" value={contact.facebook}
                    onChange={(e) => { setContact$("facebook", e.target.value); if (fieldErrors.facebook) setFieldErrors((p) => ({ ...p, facebook: "" })); }}
                    onBlur={blurFacebook} className={inputClass(!!fieldErrors.facebook)} />
                  {fieldErrors.facebook && (
                    <p className="mt-1.5 font-mono text-[11px] text-primary flex items-center gap-1">
                      <span className="material-symbols-outlined text-[13px]">error</span>{fieldErrors.facebook}
                    </p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className={labelClass}>Phone <span className="text-primary">*</span></label>
                  <input type="tel" required placeholder="09XX XXX XXXX" value={contact.phone}
                    onChange={(e) => { setContact$("phone", e.target.value); if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: "" })); }}
                    onBlur={blurPhone} className={inputClass(!!fieldErrors.phone)} />
                  {fieldErrors.phone && (
                    <p className="mt-1.5 font-mono text-[11px] text-primary flex items-center gap-1">
                      <span className="material-symbols-outlined text-[13px]">error</span>{fieldErrors.phone}
                    </p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Email <span className="text-primary">*</span></label>
                  <input type="email" required placeholder="you@example.com" value={contact.email}
                    onChange={(e) => { setContact$("email", e.target.value); if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: "" })); }}
                    onBlur={blurEmail} className={inputClass(!!fieldErrors.email)} />
                  {fieldErrors.email && (
                    <p className="mt-1.5 font-mono text-[11px] text-primary flex items-center gap-1">
                      <span className="material-symbols-outlined text-[13px]">error</span>{fieldErrors.email}
                    </p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className={labelClass}>Address Line <span className="text-primary">*</span></label>
                  <input type="text" required placeholder="House No., Street" value={contact.address_1}
                    onChange={(e) => { setContact$("address_1", e.target.value); setAddressErrors((p) => ({ ...p, address_1: "" })); }}
                    className={inputClass(!!addressErrors.address_1)} />
                  {addressErrors.address_1 && (
                    <p className="mt-1.5 font-mono text-[11px] text-primary flex items-center gap-1">
                      <span className="material-symbols-outlined text-[13px]">error</span>{addressErrors.address_1}
                    </p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Barangay <span className="text-primary">*</span></label>
                  <input type="text" required placeholder="Barangay, Subdivision" value={contact.barangay}
                    onChange={(e) => { setContact$("barangay", e.target.value); setAddressErrors((p) => ({ ...p, barangay: "" })); }}
                    className={inputClass(!!addressErrors.barangay)} />
                  {addressErrors.barangay && (
                    <p className="mt-1.5 font-mono text-[11px] text-primary flex items-center gap-1">
                      <span className="material-symbols-outlined text-[13px]">error</span>{addressErrors.barangay}
                    </p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <ProvinceCityFields
                  prefix="pre-order"
                  value={contact}
                  errors={addressErrors}
                  onChange={(v) => { setContact((prev) => ({ ...prev, ...v })); setAddressErrors((p) => ({ ...p, state: "", city: "" })); }}
                  inputClass={inputClass}
                  labelClass={labelClass}
                />
              </div>
              {canSaveAddress && (
                <button type="button" role="switch" aria-checked={saveToProfile} onClick={() => setSaveToProfile((v) => !v)}
                  className="flex items-center gap-2 font-mono text-[11px] tracking-wide text-accent/60 hover:text-primary transition-colors">
                  <div className={`w-8 h-4 rounded-full border transition-colors relative ${saveToProfile ? "bg-primary/20 border-primary" : "bg-panel border-line"}`}>
                    <div className={`absolute top-0.5 w-3 h-3 rounded-full transition-all ${saveToProfile ? "left-4 bg-primary" : "left-0.5 bg-line"}`} />
                  </div>
                  Save this address and contact info to my profile
                </button>
              )}
            </div>
          </section>

          {/* ── Products ── */}
          <section className="animate-fade-up z-10 relative" style={{ animationDelay: "160ms" }}>
            {sectionTitle("SECTION_02", "Product Selection")}
            {preOrderProducts.length === 0 ? (
              <div className="glass-panel p-8 text-center">
                <span className="material-symbols-outlined text-[32px] text-accent/20 mb-3 block">inventory_2</span>
                <p className="font-mono text-[12px] text-accent/40">No products are available for pre-order at the moment.</p>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {rows.map((row, i) => (
                    <ProductRowInput key={row.id} row={row} index={i}
                      onProductChange={updateProductId} onQtyChange={updateQty} onRemove={removeRow}
                      canRemove={rows.length > 1} products={preOrderProducts}
                      excludeIds={rows.filter((r) => r.id !== row.id && r.productId !== "").map((r) => r.productId)}
                      purchasedMap={purchasedMap} />
                  ))}
                </div>
                <button type="button" onClick={addRow}
                  className="mt-4 flex items-center gap-2 px-5 py-3 border border-line/60 text-accent/60 hover:border-primary hover:text-primary font-mono text-[12px] tracking-widest uppercase transition-colors rounded-2xl">
                  <span className="material-symbols-outlined text-[16px]">add</span>
                  Add More
                </button>
              </>
            )}
          </section>

          {/* ── Order Summary ── */}
          {rows.some((r) => r.productId) && (
            <section className="animate-fade-up z-9 relative" style={{ animationDelay: "240ms" }}>
              {sectionTitle("SECTION_03", "Order Summary")}
              <OrderSummary rows={rows} onProductClick={(p, qty) => setSelectedProductDetail({ product: p, qty })} products={preOrderProducts}
                shippingFee={shippingFee}
                deliveryPicker={
                  <div className="space-y-3">
                    <div>
                      <label className={labelClass}>Delivery <span className="text-primary">*</span></label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {([
                          { key: "jnt", icon: "local_shipping", hint: "Delivered to your address" },
                          { key: "pickup", icon: "storefront", hint: "No shipping fee" },
                        ] as const).map((m) => (
                          <button key={m.key} type="button" onClick={() => setDelivery(m.key)}
                            className={`flex items-center gap-3 py-3 px-4 border text-left transition-all ${
                              delivery === m.key ? "border-primary bg-primary/5" : "border-line/40 hover:border-line"
                            }`}>
                            <span className={`material-symbols-outlined text-[20px] ${delivery === m.key ? "text-primary" : "text-accent/40"}`}>{m.icon}</span>
                            <span>
                              <span className={`block font-mono text-[12px] tracking-wide ${delivery === m.key ? "text-primary" : "text-fg/70"}`}>{DELIVERY_METHODS[m.key]}</span>
                              <span className="block font-mono text-[10px] text-accent/40 mt-0.5">{m.hint}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                    {!isJnt && (
                      <div className="flex items-start gap-3 py-3 px-4 bg-panel border border-line/30 rounded-2xl">
                        <span className="material-symbols-outlined text-[16px] text-primary/60 mt-0.5">storefront</span>
                        <p className="font-mono text-[12px] text-accent/60 leading-relaxed whitespace-pre-line">
                          {siteContent.shipping.pickupNote || "We'll message you with the pickup details."}
                        </p>
                      </div>
                    )}
                  </div>
                }
                shippingRow={<ShippingSummaryRow delivery={delivery} quote={shippingQuote} hasCity={!!contact.city_id} />} />
            </section>
          )}

          {/* ── Payment: only when a product requires a down payment — otherwise
                 there's nothing to pay upfront, so the section doesn't show at all. ── */}
          {rows.some((r) => r.productId) && downPaymentDue > 0 && (
            <section className="animate-fade-up relative" style={{ animationDelay: "320ms" }}>
              {sectionTitle("SECTION_04", "Down Payment")}
              <p className="font-mono text-[12px] text-accent/60 leading-relaxed mb-4">
                This pre-order requires a down payment of{" "}
                <span className="text-orange-400 font-bold">₱{amountDue.toLocaleString()}</span>, then upload a screenshot
                of your payment. Verified payments are confirmed right away; anything we can&apos;t verify is put on hold
                until we check it. <span className="text-fg/70">Payment is optional — you can pre-order now and pay later; your pre-order stays on hold until we receive it.</span>
              </p>
              {selectedPaymentMethod ? (
                <PaymentMethodPicker
                  methods={[selectedPaymentMethod]}
                  value={selectedPaymentMethod.id}
                  onChange={() => {}}
                  proof={
                    <PaymentProofUpload
                      expectedAmount={amountDue}
                      value={proof}
                      onChange={(p) => { setProof(p); if (p) { setProofError(""); setError(""); } }}
                      error={proofError}
                    />
                  }
                />
              ) : (
                <div className="space-y-4">
                  <p className="border border-line/40 bg-panel px-4 py-3 font-mono text-[12px] text-accent/50 rounded-2xl">
                    Message us on Facebook for the payment details.
                  </p>
                  <div className="max-w-sm">
                    <PaymentProofUpload
                      expectedAmount={amountDue}
                      value={proof}
                      onChange={(p) => { setProof(p); if (p) { setProofError(""); setError(""); } }}
                      error={proofError}
                    />
                  </div>
                </div>
              )}
            </section>
          )}

          {error && (
            <p className="flex items-center gap-2 font-mono text-[13px] text-error">
              <span className="material-symbols-outlined text-[16px]">error</span>{error}
            </p>
          )}

          {/* Pre-order policy notice (editable in /admin/content → Payment) */}
          {stripHtml(siteContent.payment.preOrder.policy) && (
            <div className="border border-line/40 bg-panel px-4 py-4 flex gap-3 rounded-2xl">
              <span className="material-symbols-outlined text-[18px] text-primary/70 flex-shrink-0 mt-0.5">info</span>
              <div className="space-y-1">
                <p className="font-mono text-[11px] tracking-widest uppercase text-accent/60">{siteContent.payment.preOrder.policyTitle}</p>
                <div
                  className="font-mono text-[12px] text-accent/50 leading-relaxed [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_a]:text-primary [&_strong]:text-fg/80 [&_p]:mb-1"
                  dangerouslySetInnerHTML={{ __html: siteContent.payment.preOrder.policy }}
                />
              </div>
            </div>
          )}

          {/* Confirmation screenshot notice */}
          <div className="border border-orange-400/30 bg-orange-400/5 px-4 py-4 flex gap-3 rounded-2xl">
            <span className="material-symbols-outlined text-[18px] text-orange-400/70 flex-shrink-0 mt-0.5">photo_camera</span>
            <div className="space-y-1">
              <p className="font-mono text-[11px] tracking-widest uppercase text-orange-400/70">Important</p>
              <p className="font-mono text-[12px] text-accent/50 leading-relaxed">
                After submitting, please take a{" "}
                <span className="text-fg/80">screenshot of the confirmation/thank you message</span>{" "}
                and send it to our official Facebook page{" "}
                <a
                  href="https://www.facebook.com/xzviel"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  facebook.com/xzviel
                </a>{" "}
                to confirm your pre-order.
              </p>
            </div>
          </div>

          <div className="pt-2">
            <button type="submit" disabled={submitting || preOrderProducts.length === 0 || isBlocked || isFlaker}
              className="w-full sm:w-auto px-12 py-4 rounded-full bg-primary text-white font-mono text-[12px] tracking-[0.15em] uppercase hover:brightness-110 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3">
              <span className="material-symbols-outlined text-[18px]">{submitting ? "hourglass_empty" : "send"}</span>
              {submitting ? "Submitting…" : "Submit Pre-Order"}
            </button>
            <p className="mt-3 font-mono text-[11px] text-accent/40">
              A proof of payment is optional. Without one, or if it can&apos;t be verified automatically, your pre-order is placed on hold until we check it.
            </p>
          </div>
        </form>
      </div>

      {selectedProductDetail && (
        <ProductDetailModal product={selectedProductDetail.product} qty={selectedProductDetail.qty}
          onClose={() => setSelectedProductDetail(null)} />
      )}
      </main>
      <Footer />
    </>
  );
}
