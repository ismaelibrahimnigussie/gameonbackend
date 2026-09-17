const crypto = require('crypto');
const QRCode = require('qrcode');

const generateQRCode = async (data) => {
  try {
    const qrCode = await QRCode.toDataURL(JSON.stringify(data));
    return qrCode;
  } catch (error) {
    return `QR-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
};

const generateStationQR = (stationId) => {
  return `STATION-${stationId}`;
};

const generateReferenceNumber = (prefix) => {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substr(2, 5).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
};

const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

module.exports = {
  generateQRCode,
  generateStationQR,
  generateReferenceNumber,
  generateOTP
};
