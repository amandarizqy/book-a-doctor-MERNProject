const zone = { timeZone: 'Asia/Jakarta' };
export const time = (v) =>
  new Date(v).toLocaleTimeString('id-ID', { ...zone, hour: '2-digit', minute: '2-digit' });
export const dateTime = (v) =>
  `${new Date(v).toLocaleDateString('id-ID', { ...zone, dateStyle: 'full' })}, ${time(v)} WIB`;
export const today = () => new Date().toLocaleDateString('en-CA', zone);
export const statusText = {
  booked: 'Terjadwal', checked_in: 'Sudah datang', in_progress: 'Diperiksa',
  completed: 'Selesai', cancelled: 'Dibatalkan',
};
