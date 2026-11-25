const { IST_OFFSET_MINUTES } = require('./constants');

function pad(n) {
  return String(n).padStart(2, '0');
}

function combineDateTimeIST(dateStr, timeStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  const utcMillis = Date.UTC(year, month - 1, day, hour, minute) - IST_OFFSET_MINUTES * 60 * 1000;
  return new Date(utcMillis);
}

function dateStrFromUTCParts(utcDate) {
  return `${utcDate.getUTCFullYear()}-${pad(utcDate.getUTCMonth() + 1)}-${pad(utcDate.getUTCDate())}`;
}

function getISTWeekRange(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const anchor = new Date(Date.UTC(year, month - 1, day));
  const dayOfWeek = anchor.getUTCDay();
  const diffToMonday = (dayOfWeek + 6) % 7;

  const mondayAnchor = new Date(anchor);
  mondayAnchor.setUTCDate(mondayAnchor.getUTCDate() - diffToMonday);
  const weekStart = combineDateTimeIST(dateStrFromUTCParts(mondayAnchor), '00:00');

  const nextMondayAnchor = new Date(mondayAnchor);
  nextMondayAnchor.setUTCDate(nextMondayAnchor.getUTCDate() + 7);
  const weekEnd = combineDateTimeIST(dateStrFromUTCParts(nextMondayAnchor), '00:00');

  return { weekStart, weekEnd };
}

function hoursBetween(start, end) {
  return (end.getTime() - start.getTime()) / (1000 * 60 * 60);
}

function monthRangeUTC(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);
  const start = combineDateTimeIST(`${year}-${pad(month)}-01`, '00:00');
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const end = combineDateTimeIST(`${nextYear}-${pad(nextMonth)}-01`, '00:00');
  return { start, end };
}

module.exports = {
  combineDateTimeIST,
  getISTWeekRange,
  hoursBetween,
  monthRangeUTC,
};
