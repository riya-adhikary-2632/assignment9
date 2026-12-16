import { useEffect, useState } from 'react';
import './App.css';

const API_URL = 'http://localhost:3001/blogs';
const MAX_WORDS = 1000;

function countWords(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function getEmbedVideoUrl(url) {
  const clean = (url || '').trim();
  if (!clean) return '';

  const ytMatch = clean.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/
  );
  if (ytMatch && ytMatch[1]) {
    return `https://www.youtube.com/embed/${ytMatch[1]}`;
  }
  return clean;
}

function isDirectVideoFile(url) {
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test((url || '').trim());
}

const emptyForm = {
  title: '',
  author: '',
  content: '',
  imageUrl: '',
  videoUrl: '',
};

function App() {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedBlog, setSelectedBlog] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(emptyForm);
  const [formError, setFormError] = useState('');

  const fetchBlogs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(API_URL);
      if (!res.ok) {
        throw new Error(`Failed to fetch blogs (Status ${res.status}).`);
      }
      const data = await res.json();
      setBlogs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err.message ||
          'Unable to connect to JSON Server at http://localhost:3001/blogs.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlogs();
  }, []);

  const wordCount = countWords(formData.content);
  const isOverWordLimit = wordCount > MAX_WORDS;

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleStartEdit = (blog) => {
    setEditingId(blog.id);
    setSelectedBlog(null);
    setFormError('');
    setInfoMessage('');
    setFormData({
      title: blog.title || '',
      author: blog.author || '',
      content: blog.content || '',
      imageUrl: blog.imageUrl || '',
      videoUrl: blog.videoUrl || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData(emptyForm);
    setFormError('');
  };

  const handleSubmitBlog = async (e) => {
    e.preventDefault();
    setFormError('');
    setInfoMessage('');

    const currentWords = countWords(formData.content);
    if (!formData.title.trim()) {
      setFormError('Please enter a blog title.');
      return;
    }
    if (!formData.content.trim()) {
      setFormError('Please enter blog content.');
      return;
    }
    if (currentWords > MAX_WORDS) {
      setFormError(
        `Blog content exceeds the ${MAX_WORDS}-word limit (currently ${currentWords} words).`
      );
      return;
    }

    setSubmitting(true);
    setError('');

    const payload = {
      title: formData.title.trim(),
      author: formData.author.trim() || 'Anonymous',
      content: formData.content.trim(),
      imageUrl: formData.imageUrl.trim(),
      videoUrl: formData.videoUrl.trim(),
      createdAt: new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    };

    try {
      if (editingId !== null) {
        const res = await fetch(`${API_URL}/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          throw new Error(`Failed to update blog (Status ${res.status}).`);
        }
        const updated = await res.json();
        setBlogs((prev) =>
          prev.map((item) => (item.id === editingId ? updated : item))
        );
        setEditingId(null);
        setFormData(emptyForm);
        setInfoMessage('Blog post updated successfully.');
      } else {
        const res = await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          throw new Error(`Failed to create blog (Status ${res.status}).`);
        }
        const created = await res.json();
        setBlogs((prev) => [created, ...prev]);
        setFormData(emptyForm);
        setInfoMessage('New blog post published.');
      }
    } catch (err) {
      setError(
        err.message ||
          'API request failed. Make sure JSON Server is running on port 3001.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBlog = async (id) => {
    setError('');
    setInfoMessage('');
    try {
      const res = await fetch(`${API_URL}/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        throw new Error(`Failed to delete blog (Status ${res.status}).`);
      }
      setBlogs((prev) => prev.filter((item) => item.id !== id));
      if (selectedBlog && selectedBlog.id === id) {
        setSelectedBlog(null);
      }
      if (editingId === id) {
        handleCancelEdit();
      }
      setInfoMessage('Blog post deleted.');
    } catch (err) {
      setError(err.message || 'Unable to delete blog post.');
    }
  };

  const filteredBlogs = blogs.filter((blog) => {
    const q = searchKeyword.trim().toLowerCase();
    if (!q) return true;
    return (
      (blog.title || '').toLowerCase().includes(q) ||
      (blog.author || '').toLowerCase().includes(q) ||
      (blog.content || '').toLowerCase().includes(q)
    );
  });

  const renderMedia = (blog, isDetail = false) => {
    const hasImage = Boolean(blog.imageUrl && blog.imageUrl.trim());
    const hasVideo = Boolean(blog.videoUrl && blog.videoUrl.trim());
    const embedUrl = hasVideo ? getEmbedVideoUrl(blog.videoUrl) : '';

    return (
      <>
        {hasImage && (
          <div className={isDetail ? 'detail-media-wrap' : 'card-media-wrap'}>
            <img
              src={blog.imageUrl}
              alt={blog.title}
              className="blog-image"
            />
          </div>
        )}

        {hasVideo && (
          <div className={isDetail ? 'detail-media-wrap' : 'card-media-wrap'}>
            {isDirectVideoFile(blog.videoUrl) ? (
              <video controls className="blog-video" src={blog.videoUrl}>
                Your browser does not support the video tag.
              </video>
            ) : (
              <iframe
                title={`video-${blog.id}`}
                src={embedUrl}
                className="blog-iframe"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            )}
          </div>
        )}
      </>
    );
  };

  return (
    <div className="blog-app">
      <header className="blog-header">
        <div>
          <h1>CRUD Blog Application</h1>
          <p>Create, view, update, delete, and search blog posts via JSON Server</p>
        </div>
        <button type="button" className="btn-refresh" onClick={fetchBlogs}>
          Refresh Blogs
        </button>
      </header>

      <main className="blog-main">
        {/* API Error Message */}
        {error && (
          <div className="alert-error" role="alert">
            <strong>API Error:</strong> {error}
          </div>
        )}

        {/* Info / Confirmation Message */}
        {infoMessage && !error && (
          <div className="alert-info">
            <span>{infoMessage}</span>
            <button
              type="button"
              className="alert-close"
              onClick={() => setInfoMessage('')}
            >
              ✕
            </button>
          </div>
        )}

        {/* Create / Edit Blog Form */}
        <section className="card-panel">
          <h2>{editingId !== null ? 'Edit Blog Post' : 'Add New Blog'}</h2>

          {formError && <p className="form-error-msg">{formError}</p>}

          <form onSubmit={handleSubmitBlog} className="blog-form">
            <div className="form-row-2">
              <div className="field-col">
                <label htmlFor="blog-title">Blog Title *</label>
                <input
                  id="blog-title"
                  name="title"
                  type="text"
                  placeholder="Enter blog title"
                  value={formData.title}
                  onChange={handleFieldChange}
                />
              </div>

              <div className="field-col">
                <label htmlFor="blog-author">Author</label>
                <input
                  id="blog-author"
                  name="author"
                  type="text"
                  placeholder="Your name"
                  value={formData.author}
                  onChange={handleFieldChange}
                />
              </div>
            </div>

            <div className="field-col">
              <div className="label-with-counter">
                <label htmlFor="blog-content">Blog Content (Text) *</label>
                <span
                  className={
                    isOverWordLimit ? 'word-counter over-limit' : 'word-counter'
                  }
                >
                  Words: {wordCount} / {MAX_WORDS}
                </span>
              </div>
              <textarea
                id="blog-content"
                name="content"
                rows="6"
                placeholder="Write your blog post here (up to 1000 words)..."
                value={formData.content}
                onChange={handleFieldChange}
              />
            </div>

            <div className="form-row-2">
              <div className="field-col">
                <label htmlFor="blog-image">Image URL (Optional)</label>
                <input
                  id="blog-image"
                  name="imageUrl"
                  type="url"
                  placeholder="https://example.com/image.jpg"
                  value={formData.imageUrl}
                  onChange={handleFieldChange}
                />
              </div>

              <div className="field-col">
                <label htmlFor="blog-video">
                  Video URL — YouTube or .mp4 (Optional)
                </label>
                <input
                  id="blog-video"
                  name="videoUrl"
                  type="url"
                  placeholder="https://www.youtube.com/watch?v=... or video.mp4"
                  value={formData.videoUrl}
                  onChange={handleFieldChange}
                />
              </div>
            </div>

            <div className="form-btn-group">
              <button
                type="submit"
                className="btn-primary"
                disabled={submitting || isOverWordLimit}
              >
                {submitting
                  ? 'Saving...'
                  : editingId !== null
                  ? 'Update Blog'
                  : 'Publish Blog'}
              </button>

              {editingId !== null && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleCancelEdit}
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Single Blog Detail View */}
        {selectedBlog && (
          <section className="card-panel detail-view">
            <div className="detail-top-bar">
              <h2>Viewing Blog Post</h2>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSelectedBlog(null)}
              >
                Close View
              </button>
            </div>

            <h3 className="detail-title">{selectedBlog.title}</h3>
            <p className="blog-meta">
              By <strong>{selectedBlog.author || 'Anonymous'}</strong> •{' '}
              {selectedBlog.createdAt || 'Recent'} •{' '}
              {countWords(selectedBlog.content)} words
            </p>

            {renderMedia(selectedBlog, true)}

            <p className="detail-body-text">{selectedBlog.content}</p>

            <div className="card-actions">
              <button
                type="button"
                className="btn-edit"
                onClick={() => handleStartEdit(selectedBlog)}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn-delete"
                onClick={() => handleDeleteBlog(selectedBlog.id)}
              >
                Delete
              </button>
            </div>
          </section>
        )}

        {/* Search & Blogs List */}
        <section className="card-panel">
          <div className="list-toolbar">
            <h2>All Blogs ({filteredBlogs.length})</h2>
            <input
              type="search"
              className="search-input"
              placeholder="Search blogs by keyword (title, author, content)..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              aria-label="Search blogs by keyword"
            />
          </div>

          {/* Loading Indicator */}
          {loading ? (
            <div className="loading-state">
              <div className="spinner" aria-hidden="true"></div>
              <p>Loading blogs from JSON Server...</p>
            </div>
          ) : filteredBlogs.length === 0 ? (
            /* Appropriate Message When No Blogs Are Available */
            <div className="empty-state-box">
              {searchKeyword.trim() ? (
                <>
                  <p>
                    No blogs found matching keyword &ldquo;{searchKeyword.trim()}
                    &rdquo;.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setSearchKeyword('')}
                  >
                    Clear Search
                  </button>
                </>
              ) : (
                <p>
                  No blogs are available right now. Use the form above to add
                  your first blog post.
                </p>
              )}
            </div>
          ) : (
            <div className="blogs-grid">
              {filteredBlogs.map((blog) => (
                <article key={blog.id} className="blog-card">
                  {renderMedia(blog, false)}

                  <div className="blog-card-content">
                    <h3>{blog.title}</h3>
                    <p className="blog-meta">
                      By <strong>{blog.author || 'Anonymous'}</strong> •{' '}
                      {blog.createdAt || 'Recent'} • {countWords(blog.content)}{' '}
                      words
                    </p>
                    <p className="blog-excerpt">
                      {blog.content.length > 170
                        ? `${blog.content.slice(0, 170)}...`
                        : blog.content}
                    </p>
                  </div>

                  <div className="card-actions">
                    <button
                      type="button"
                      className="btn-view"
                      onClick={() => {
                        setSelectedBlog(blog);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      className="btn-edit"
                      onClick={() => handleStartEdit(blog)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-delete"
                      onClick={() => handleDeleteBlog(blog.id)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;