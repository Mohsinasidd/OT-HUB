import apiClient from './client';

export function listSlots(params) {
  return apiClient.get('/slots', { params }).then((res) => res.data);
}

export function getSlot(id) {
  return apiClient.get(`/slots/${id}`).then((res) => res.data.slot);
}

export function createSlot(data) {
  return apiClient.post('/slots', data).then((res) => res.data.slot);
}

export function updateSlot(id, data) {
  return apiClient.patch(`/slots/${id}`, data).then((res) => res.data.slot);
}

export function cancelSlot(id) {
  return apiClient.post(`/slots/${id}/cancel`).then((res) => res.data.slot);
}

export function signUpForSlot(id) {
  return apiClient.post(`/slots/${id}/signups`).then((res) => res.data.signup);
}

export function listSlotSignups(id) {
  return apiClient.get(`/slots/${id}/signups`).then((res) => res.data.signups);
}
