export const GENDER_TYPES = [
  { value: 'male', label: 'Male', short: 'Male' },
  { value: 'female', label: 'Female', short: 'Female' },
  { value: 'both', label: 'Mixed / Both', short: 'Mixed' },
];

export const AVAILABILITY_STATUSES = [
  { value: 'available', label: 'Available' },
  { value: 'limited', label: 'Limited Availability' },
  { value: 'occupied', label: 'Fully Booked' },
];

export const WATER_STATUSES = [
  { value: 'available', label: 'Available' },
  { value: 'limited', label: 'Limited Supply' },
  { value: 'not_available', label: 'Not Available' },
];

export const PROPERTY_TYPES = [
  { value: 'single', label: 'Single Room' },
  { value: 'shared', label: 'Shared Room' },
  { value: 'room', label: 'Private Room' },
  { value: 'annex', label: 'Annex / Studio' },
];

export const OCCUPANCY_TYPES = [
  { value: 'single', label: 'Single' },
  { value: 'two', label: 'Two Sharing' },
  { value: 'multiple', label: 'Multiple Beds' },
];

export const FACILITIES = [
  { id: 'wifi', label: 'Wi-Fi', icon: 'Wifi' },
  { id: 'ac', label: 'Air Conditioning', icon: 'Snowflake' },
  { id: 'parking', label: 'Parking', icon: 'Car' },
  { id: 'kitchen', label: 'Kitchen Access', icon: 'Utensils' },
  { id: 'attached_bath', label: 'Attached Bath', icon: 'Bath' },
  { id: 'laundry', label: 'Laundry', icon: 'Shirt' },
  { id: 'study_desk', label: 'Study Desk', icon: 'BookOpen' },
  { id: 'cctv', label: 'CCTV Security', icon: 'ShieldCheck' },
  { id: 'meals', label: 'Meals Included', icon: 'Soup' },
  { id: 'balcony', label: 'Balcony', icon: 'Sun' },
  { id: 'hot_water', label: 'Hot Water', icon: 'Flame' },
  { id: 'power_backup', label: 'Power Backup', icon: 'Zap' },
];

export const BOOKING_STATUS_META = {
  pending: { label: 'Pending Approval', color: 'amber' },
  accepted: { label: 'Accepted', color: 'blue' },
  rejected: { label: 'Rejected', color: 'red' },
  awaiting_payment: { label: 'Awaiting Payment', color: 'indigo' },
  confirmed: { label: 'Confirmed', color: 'emerald' },
  cancelled: { label: 'Cancelled', color: 'slate' },
  expired: { label: 'Expired', color: 'slate' },
  completed: { label: 'Completed', color: 'emerald' },
  disputed: { label: 'Disputed', color: 'red' },
};

export const RATING_CATEGORIES = [
  { key: 'cleanliness', label: 'Cleanliness' },
  { key: 'safety', label: 'Safety' },
  { key: 'ownerBehaviour', label: 'Owner behaviour' },
  { key: 'facilities', label: 'Facilities' },
  { key: 'valueForMoney', label: 'Value for money' },
  { key: 'location', label: 'Location' },
];

export const DISTANCE_OPTIONS = [
  { value: 0, label: 'Any distance' },
  { value: 1, label: 'Within 1 km' },
  { value: 5, label: 'Within 5 km' },
  { value: 10, label: 'Within 10 km' },
  { value: 25, label: 'Within 25 km' },
];

export const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'nearby', label: 'Nearby' },
  { value: 'cheapest', label: 'Cheapest' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'newest', label: 'Newest' },
];
