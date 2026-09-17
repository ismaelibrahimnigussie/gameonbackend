const calculateDuration = (startTime, endTime) => {
  const diff = new Date(endTime) - new Date(startTime);
  const minutes = Math.floor(diff / 60000);
  return minutes;
};

const formatDate = (date) => {
  return new Date(date).toISOString().split('T')[0];
};

const formatDateTime = (date) => {
  return new Date(date).toISOString().replace('T', ' ').substring(0, 19);
};

const isValidPhone = (phone) => {
  const phoneRegex = /^[0-9]{10,15}$/;
  return phoneRegex.test(phone);
};

const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

module.exports = {
  calculateDuration,
  formatDate,
  formatDateTime,
  isValidPhone,
  isValidEmail
};