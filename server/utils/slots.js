// Jam praktik memakai waktu klinik (default WIB)
const OFFSET = process.env.CLINIC_UTC_OFFSET || '+07:00';
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const pad = (n) => String(n).padStart(2, '0');
const isDate = (d) => {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const x = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(x.getTime()) && x.toISOString().startsWith(d);
};

// Semua slot satu dokter pada satu tanggal, dari jadwal mingguannya
function slotsFor(schedules, date) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  const result = [];
  for (const s of schedules.filter((x) => x.dayOfWeek === day)) {
    for (let m = toMin(s.startTime); m + s.slotMinutes <= toMin(s.endTime); m += s.slotMinutes) {
      result.push(new Date(`${date}T${pad(Math.floor(m / 60))}:${pad(m % 60)}:00${OFFSET}`));
    }
  }
  return result;
}

// Tanggal (di zona klinik) dari sebuah waktu
function clinicDate(time) {
  const sign = OFFSET[0] === '-' ? -1 : 1;
  return new Date(time.getTime() + sign * toMin(OFFSET.slice(1)) * 60000).toISOString().slice(0, 10);
}

module.exports = { slotsFor, clinicDate, isDate, toMin };
