import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart,
  MessageCircle,
  Share2,
  Image as ImageIcon,
  Send,
  BadgeCheck,
  UserPlus,
  UserCheck,
  X,
  MapPin,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDateTime } from '../services/geo';
import { uploadPropertyMedia } from '../services/store';
import { handleImageError } from '../utils/imageFallback';

export default function CommunityPage() {
  const {
    state,
    currentUser,
    userFollowing,
    getFollowerCount,
    createPost,
    togglePostLike,
    addPostComment,
    sharePost,
    toggleFollowUser,
    openAuthModal,
    showToast,
  } = useApp();

  const [text, setText] = useState('');
  const [image, setImage] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState({});
  const [openComments, setOpenComments] = useState({});

  const posts = [...(state.posts || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const providers = state.users.filter((u) => u.role === 'owner');

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadPropertyMedia(currentUser?.id || 'guest', 'posts', file);
      setImage(url);
    } catch {
      showToast('Failed to load photo', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handlePost = (e) => {
    e.preventDefault();
    if (!currentUser) {
      openAuthModal('login');
      return;
    }
    if (!text.trim() && !image) return;
    createPost({ text, image, propertyId });
    setText('');
    setImage('');
    setPropertyId('');
  };

  const handleCommentSubmit = (postId) => {
    const val = commentDrafts[postId] || '';
    if (!val.trim()) return;
    addPostComment(postId, val);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    setOpenComments((prev) => ({ ...prev, [postId]: true }));
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-24 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Community Feed</h1>
        <p className="mt-1 text-sm text-slate-500">
          Updates from boarding providers, student tips, room photos, and discussions.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Main Feed */}
        <div className="space-y-5 lg:col-span-8">
          {/* Composer */}
          <form onSubmit={handlePost} className="card p-5">
            <div className="flex gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                {currentUser ? currentUser.name?.charAt(0) : '?'}
              </div>
              <div className="min-w-0 flex-1 space-y-3">
                <textarea
                  rows={2}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    currentUser
                      ? 'Share a room update, boarding tip, or question with the community...'
                      : 'Sign in free to share posts, photos, and follow providers...'
                  }
                  className="input-field resize-none"
                />

                {image && (
                  <div className="relative inline-block overflow-hidden rounded-2xl border border-slate-200">
                    <img src={image} alt="Upload preview" className="max-h-52 object-cover" />
                    <button
                      type="button"
                      onClick={() => setImage('')}
                      className="absolute right-2 top-2 rounded-full bg-slate-900/80 p-1 text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="btn-secondary cursor-pointer py-1.5 px-3 text-xs">
                      <ImageIcon className="h-3.5 w-3.5 text-brand-600" />
                      {uploading ? 'Loading...' : 'Add Photo'}
                      <input type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
                    </label>
                    <select
                      value={propertyId}
                      onChange={(e) => setPropertyId(e.target.value)}
                      className="input-field w-auto py-1.5 text-xs"
                    >
                      <option value="">Tag a property (optional)</option>
                      {state.properties.filter((p) => p.approvalStatus === 'approved').map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="btn-primary py-2 px-4 text-xs">
                    <Send className="h-3.5 w-3.5" />
                    Post
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* Posts */}
          {posts.map((post) => {
            const liked = currentUser && post.likes?.includes(currentUser.id);
            const following = userFollowing.includes(post.authorId);
            const showComments = openComments[post.id] || (post.comments?.length || 0) > 0;
            return (
              <article key={post.id} id={post.id} className="card overflow-hidden">
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
                        {post.authorName?.charAt(0) || 'U'}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900">{post.authorName}</span>
                          {post.authorVerified && <BadgeCheck className="h-4 w-4 text-brand-600" />}
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-500">
                            {post.authorRole === 'owner' ? 'Provider' : 'Member'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {formatDateTime(post.createdAt)} · {getFollowerCount(post.authorId)} followers
                        </p>
                      </div>
                    </div>

                    {currentUser?.id !== post.authorId && (
                      <button
                        type="button"
                        onClick={() => toggleFollowUser(post.authorId)}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                          following ? 'bg-slate-100 text-slate-700' : 'bg-brand-50 text-brand-700 hover:bg-brand-100'
                        }`}
                      >
                        {following ? (
                          <>
                            <UserCheck className="h-3 w-3" /> Following
                          </>
                        ) : (
                          <>
                            <UserPlus className="h-3 w-3" /> Follow
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {post.text && <p className="mt-3 text-sm leading-relaxed text-slate-700">{post.text}</p>}

                  {post.propertySlug && (
                    <Link
                      to={`/property/${post.propertySlug}`}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      {post.propertyName}
                    </Link>
                  )}
                </div>

                {post.image && (
                  <img
                    src={post.image}
                    alt="Post"
                    onError={(e) => handleImageError(e, post.propertyName || 'Findplace Post')}
                    className="max-h-[420px] w-full object-cover"
                  />
                )}

                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs font-semibold text-slate-600">
                  <button
                    type="button"
                    onClick={() => togglePostLike(post.id)}
                    className={`inline-flex items-center gap-1.5 hover:text-rose-600 ${liked ? 'text-rose-600' : ''}`}
                  >
                    <Heart className={`h-4 w-4 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
                    Like ({post.likes?.length || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))}
                    className="inline-flex items-center gap-1.5 hover:text-brand-600"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Comment ({post.comments?.length || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => sharePost(post.id)}
                    className="inline-flex items-center gap-1.5 hover:text-brand-600"
                  >
                    <Share2 className="h-4 w-4" />
                    Share ({post.shares || 0})
                  </button>
                </div>

                {showComments && (
                  <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4 space-y-3">
                    {(post.comments || []).map((c) => (
                      <div key={c.id} className="rounded-xl bg-white p-3 text-xs border border-slate-100">
                        <span className="font-bold text-slate-900">{c.authorName}</span>
                        <p className="mt-0.5 text-slate-600">{c.text}</p>
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={commentDrafts[post.id] || ''}
                        onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCommentSubmit(post.id);
                          }
                        }}
                        placeholder="Write a comment..."
                        className="input-field bg-white py-2 text-xs"
                      />
                      <button type="button" onClick={() => handleCommentSubmit(post.id)} className="btn-primary py-2 px-3 text-xs">
                        Reply
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {/* Right Sidebar: Suggested Service Providers */}
        <aside className="lg:col-span-4">
          <div className="card sticky top-20 p-5">
            <h3 className="text-sm font-bold text-slate-900">Registered Service Providers</h3>
            <p className="mt-0.5 text-xs text-slate-500">Follow owners to catch new rooms and price drops.</p>
            <div className="mt-4 space-y-3">
              {providers.map((owner) => {
                const following = userFollowing.includes(owner.id);
                return (
                  <div key={owner.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                        {owner.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <p className="truncate text-xs font-bold text-slate-900">{owner.name}</p>
                          {owner.ownerVerified && <BadgeCheck className="h-3.5 w-3.5 text-brand-600 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-slate-500">{getFollowerCount(owner.id)} followers</p>
                      </div>
                    </div>
                    {currentUser?.id !== owner.id && (
                      <button
                        type="button"
                        onClick={() => toggleFollowUser(owner.id)}
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          following ? 'bg-white text-slate-600 ring-1 ring-slate-200' : 'bg-brand-600 text-white'
                        }`}
                      >
                        {following ? 'Following' : 'Follow'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
