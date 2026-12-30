import React, { useState } from 'react';
import { User, Bell, Building2, CheckCircle2, Camera } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { requestPushPermission } from '../services/notifications';
import { uploadPropertyMedia } from '../services/store';
import { SRI_LANKA_DISTRICTS, UNIVERSITIES } from '../data/locations';
import EmptyState from '../components/common/EmptyState';

export default function ProfilePage() {
  const { state, currentUser, userFollowing, getFollowerCount, updateProfile, openAuthModal, showToast } = useApp();
  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [preferredGender, setPreferredGender] = useState(currentUser?.preferredGender || 'both');
  const [district, setDistrict] = useState(currentUser?.district || 'Colombo');
  const [university, setUniversity] = useState(currentUser?.university || '');
  const [pushStatus, setPushStatus] = useState('Not enabled');

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={User}
          title="Sign in to manage your profile"
          description="Create your profile photo, bio, preferred boarding type, and follow trusted providers."
          action={<button onClick={() => openAuthModal('register')} className="btn-primary">Create Free Account</button>}
        />
      </div>
    );
  }

  const followersCount = getFollowerCount(currentUser.id);
  const myPosts = (state.posts || []).filter((p) => p.authorId === currentUser.id);

  const handleSave = (e) => {
    e.preventDefault();
    updateProfile({ name, phone, bio, preferredGender, district, university });
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadPropertyMedia(currentUser.id, 'avatar', file);
      updateProfile({ avatar: url });
    } catch {
      showToast('Could not upload profile photo', 'error');
    }
  };

  const handleEnablePush = async () => {
    const result = await requestPushPermission();
    if (result.granted) {
      setPushStatus(result.mode === 'fcm' ? 'Connected to Firebase Cloud Messaging' : 'Browser alerts enabled (Demo mode)');
      showToast('Push notifications enabled!');
    } else {
      setPushStatus(result.reason || 'Permission declined');
      showToast(result.reason || 'Could not enable notifications', 'info');
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-24 sm:px-6 lg:px-8">
      <div className="card p-6">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <div className="relative">
            {currentUser.avatar ? (
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="h-20 w-20 rounded-3xl object-cover ring-2 ring-brand-100"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-brand-600 text-2xl font-bold text-white">
                {currentUser.name?.charAt(0) || 'U'}
              </div>
            )}
            <label
              className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-brand-600 shadow-md ring-1 ring-slate-200 hover:bg-brand-50"
              title="Upload profile photo"
            >
              <Camera className="h-4 w-4" />
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </label>
          </div>

          <div className="flex-1">
            <h1 className="text-2xl font-extrabold text-slate-900">{currentUser.name}</h1>
            <p className="text-sm text-slate-500">
              {currentUser.email} · <span className="font-semibold capitalize text-brand-600">{currentUser.role === 'owner' ? 'Service Provider' : currentUser.role}</span>
            </p>
            {currentUser.bio && <p className="mt-1.5 text-sm text-slate-600">{currentUser.bio}</p>}
            <div className="mt-3 flex gap-5 text-xs">
              <span><strong className="text-slate-900">{followersCount}</strong> <span className="text-slate-500">Followers</span></span>
              <span><strong className="text-slate-900">{userFollowing.length}</strong> <span className="text-slate-500">Following</span></span>
              <span><strong className="text-slate-900">{myPosts.length}</strong> <span className="text-slate-500">Posts</span></span>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="card mt-6 space-y-5 p-6">
        <h2 className="text-base font-bold text-slate-900">Edit Profile &amp; Preferences</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">Full Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">Mobile Number</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold text-slate-600">Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell others a bit about yourself, university, or boarding preferences..."
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">Preferred Boarding Gender</label>
            <select value={preferredGender} onChange={(e) => setPreferredGender(e.target.value)} className="input-field">
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="both">Both / Mixed</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">District</label>
            <select value={district} onChange={(e) => setDistrict(e.target.value)} className="input-field">
              {SRI_LANKA_DISTRICTS.map((d) => (
                <option key={d.name} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold text-slate-600">University / Workplace (Optional)</label>
            <select value={university} onChange={(e) => setUniversity(e.target.value)} className="input-field">
              <option value="">None selected</option>
              {UNIVERSITIES.map((u) => (
                <option key={u.id} value={u.name}>{u.name}</option>
              ))}
            </select>
          </div>
        </div>
        <button type="submit" className="btn-primary">
          <CheckCircle2 className="h-4 w-4" />
          Save Profile
        </button>
      </form>

      <div className="card mt-6 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Push Notifications (FCM)</h3>
            <p className="text-xs text-slate-500">Status: {pushStatus}</p>
          </div>
        </div>
        <button type="button" onClick={handleEnablePush} className="btn-secondary text-xs">
          Enable Push Alerts
        </button>
      </div>

      {currentUser.role === 'customer' && (
        <div className="card mt-6 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Also renting out a room?</h3>
              <p className="text-xs text-slate-500">One account can act as both a customer and Service Provider.</p>
            </div>
          </div>
          <button type="button" onClick={() => updateProfile({ role: 'owner', subscriptionPlan: 'free' })} className="btn-primary text-xs">
            Enable Provider Mode
          </button>
        </div>
      )}
    </div>
  );
}
