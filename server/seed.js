// Demo data: 20 shops across 6 Bangladeshi districts + 5 customers across 5 districts.
// Run once: node seed.js   (all passwords: 123456). Safe to re-run .
const bcrypt = require('bcryptjs');
const { state, save, nextId } = require('./db');

const C = { // district: [lat, lng]
  Dhaka: [23.7806, 90.4075], Chattogram: [22.3569, 91.7832], Rajshahi: [24.3745, 88.6042],
  Khulna: [22.8456, 89.5403], Sylhet: [24.8949, 91.8687], Barishal: [22.7010, 90.3535],
};
// [shop name, district, area, dLat, dLng]
const shops = [
  ['Gentleman’s Cut', 'Dhaka', 'Dhanmondi', 0.00, 0.00], ['Royal Barber Lounge', 'Dhaka', 'Gulshan', 0.04, 0.02],
  ['Urban Fade Studio', 'Dhaka', 'Uttara', 0.11, -0.01], ['Mirpur Trim House', 'Dhaka', 'Mirpur', 0.05, -0.05],
  ['Port City Barbers', 'Chattogram', 'GEC Circle', 0.00, 0.00], ['Sharp Edge Salon', 'Chattogram', 'Agrabad', -0.03, 0.02],
  ['Hill View Cuts', 'Chattogram', 'Khulshi', 0.02, 0.03], ['Kornel Grooming', 'Chattogram', 'Pahartali', 0.07, -0.02],
  ['Silk City Salon', 'Rajshahi', 'Shaheb Bazar', 0.00, 0.00], ['Padma Barber Shop', 'Rajshahi', 'Uposhohor', 0.03, 0.02],
  ['Rajshahi Classic Cuts', 'Rajshahi', 'Kazla', -0.04, 0.03],
  ['Sundarban Barbers', 'Khulna', 'Sonadanga', 0.00, 0.00], ['Rupsha Hair Studio', 'Khulna', 'Khalishpur', 0.04, -0.02],
  ['Khulna Fade Club', 'Khulna', 'Daulatpur', 0.06, 0.01],
  ['Tea Garden Salon', 'Sylhet', 'Zindabazar', 0.00, 0.00], ['Surma Barber Lounge', 'Sylhet', 'Ambarkhana', 0.02, 0.01],
  ['Sylhet Style Hub', 'Sylhet', 'Subid Bazar', -0.03, -0.02],
  ['River Town Barbers', 'Barishal', 'Sadar Road', 0.00, 0.00], ['Kirtankhola Cuts', 'Barishal', 'Rupatoli', 0.03, 0.01],
  ['Barishal Barber House', 'Barishal', 'Nathullabad', -0.02, 0.04],
];
// [name, district, area, dLat, dLng]  (placed a bit away from the shops so distances differ)
const customers = [
  ['Rahim Uddin', 'Dhaka', 'Farmgate', 0.02, 0.01], ['Tanvir Ahmed', 'Chattogram', 'Nasirabad', 0.015, 0.02],
  ['Sabbir Hossain', 'Rajshahi', 'Boalia', 0.01, 0.01], ['Nusrat Jahan', 'Khulna', 'Boyra', 0.02, -0.01],
  ['Imran Chowdhury', 'Sylhet', 'Lakkatura', 0.025, 0.02],
];
// Re-seed cleanly: drop accounts created by an earlier run of this script.
const old = new Set(state.users.filter((u) => u.email.endsWith('@barberflow.test')).map((u) => u.id));
const oldShops = new Set(state.shops.filter((x) => old.has(x.ownerId)).map((x) => x.id));
state.users = state.users.filter((u) => !old.has(u.id));
state.shops = state.shops.filter((x) => !oldShops.has(x.id));
state.services = state.services.filter((x) => !oldShops.has(x.shopId));
state.barbers = state.barbers.filter((x) => !oldShops.has(x.shopId));
const hash = bcrypt.hashSync('123456', 10), now = () => new Date().toISOString();
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
const at = (d, dl, dg) => [+(C[d][0] + dl).toFixed(5), +(C[d][1] + dg).toFixed(5)];
const services = [['Haircut', 300, 30], ['Beard Trim', 150, 20], ['Haircut + Beard', 400, 45], ['Hair Wash & Style', 200, 25]];
const barbers = ['Karim', 'Sohel', 'Jamal'];

for (const s of state.shops) if (s.lat == null && C[s.city?.toLowerCase().replace(/^./, (c) => c.toUpperCase())]) {
  [s.lat, s.lng] = at(s.city.replace(/^./, (c) => c.toUpperCase()), 0.005, 0.005);
}
shops.forEach(([name, d, area, dl, dg], i) => {
  const email = `shop${i + 2}@gmail.com`; // shop-1 is the pre-existing owner
  if (state.users.some((u) => u.email === email)) return;
  const [lat, lng] = at(d, dl, dg), ownerId = nextId(), shopId = nextId();
  state.users.push({ id: ownerId, name: `shop-${i + 2}`, email, phone: `0171${String(1000000 + i * 1111).slice(0, 7)}`, role: 'owner',
    password: hash, address: `${area}, ${d}`, city: d, lat, lng, createdAt: now() });
  state.shops.push({ id: shopId, ownerId, name, address: `${area}, ${d}`, city: d, phone: `0171${String(1000000 + i * 1111).slice(0, 7)}`,
    description: `${name} – quality cuts and grooming in ${area}.`, openHours: '10:00 AM - 9:00 PM', lat, lng, createdAt: now() });
  services.forEach(([n, price, duration]) => state.services.push({ id: nextId(), shopId, name: n, price, duration }));
  barbers.forEach((n) => state.barbers.push({ id: nextId(), shopId, name: n }));
});
customers.forEach(([name, d, area, dl, dg], i) => {
  const email = `customer${i + 1}@gmail.com`;
  if (state.users.some((u) => u.email === email)) return;
  const [lat, lng] = at(d, dl, dg);
  state.users.push({ id: nextId(), name: `customer-${i + 1}`, email, phone: `0181${String(2000000 + i * 1357).slice(0, 7)}`, role: 'customer',
    password: hash, address: `${area}, ${d}`, city: d, lat, lng, createdAt: now() });
});
save();
console.log(`Shops: ${state.shops.length}, customers: ${state.users.filter((u) => u.role === 'customer').length}`);
