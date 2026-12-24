const zone = { timeZone: 'Asia/Jakarta' };
export const time = (v) =>
  new Date(v).toLocaleTimeString('en-US', { ...zone, hour: '2-digit', minute: '2-digit' });
export const dateTime = (v) =>
  `${new Date(v).toLocaleDateString('en-US', { ...zone, dateStyle: 'full' })}, ${time(v)} WIB`;
export const today = () => new Date().toLocaleDateString('en-CA', zone);
export const statusText = {
  booked: 'Scheduled', checked_in: 'Checked in', in_progress: 'In progress',
  completed: 'Completed', cancelled: 'Cancelled',
};
