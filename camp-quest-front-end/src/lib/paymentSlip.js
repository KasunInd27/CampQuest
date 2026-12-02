import axios from './axios';
import toast from 'react-hot-toast';

// Payment slips are private: they are fetched through the authenticated API
// (owner or admin only) and shown from a temporary in-browser object URL.
export const openPaymentSlip = async (orderId) => {
  // Open the tab synchronously so the browser does not treat it as a blocked popup.
  const viewer = window.open('', '_blank');
  try {
    const response = await axios.get(`/orders/${orderId}/payment-slip`, { responseType: 'blob' });
    const url = URL.createObjectURL(response.data);
    if (viewer) {
      viewer.location.href = url;
    } else {
      window.location.assign(url);
    }
    // Release the object URL once the viewer has had time to load it.
    setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
  } catch (error) {
    if (viewer) viewer.close();
    toast.error(error.response?.status === 404 ? 'Payment slip not found' : 'Unable to open payment slip');
  }
};
