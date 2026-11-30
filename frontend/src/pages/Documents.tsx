
import { useEffect, useState } from 'react'
import {
  Upload,
  Search,
  FileText,
  Trash2,
  CalendarDays,
  X,
  FolderOpen,
  AlertCircle,
  File,
  BookOpen,
  Loader2,
  Image as ImageIcon,
  Eye,
} from 'lucide-react'

import {
  getDocuments,
  uploadDocument,
  deleteDocument,
  extractDocument,
  getDocumentFileBlob,
} from '../services/api'

import type { Document } from '../services/api'

function Documents() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const [showModal, setShowModal] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const [readingId, setReadingId] = useState<number | null>(null)
  const [readLoading, setReadLoading] = useState(false)
  const [readError, setReadError] = useState('')
  const [extractedText, setExtractedText] = useState('')
  const [extractedTitle, setExtractedTitle] = useState('')
  const [characterCount, setCharacterCount] = useState(0)

  const [previewImage, setPreviewImage] = useState<Document | null>(null)
  const [imageErrors, setImageErrors] = useState<number[]>([])
  const [imageUrls, setImageUrls] = useState<Record<number, string>>({})

  const [form, setForm] = useState({
    title: '',
    category: '',
    expiry_date: '',
    notes: '',
  })

  const inputClass =
    'w-full min-w-0 rounded-xl border border-white/10 bg-[#080d18] px-3 py-3 text-base text-white outline-none transition focus:border-blue-500 sm:px-4'

  const getErrorMessage = (err: unknown, fallback: string) => {
    if (
      typeof err === 'object' &&
      err !== null &&
      'response' in err &&
      typeof err.response === 'object' &&
      err.response !== null &&
      'data' in err.response &&
      typeof err.response.data === 'object' &&
      err.response.data !== null &&
      'message' in err.response.data
    ) {
      return String(err.response.data.message)
    }

    return fallback
  }

  const loadDocuments = async () => {
    try {
      setError('')
      const data = await getDocuments()
      setDocuments(data)
    } catch {
      setError('Unable to load documents. Check that the backend is running.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadDocuments()
  }, [])

  useEffect(() => {
    let active = true
    const urls: string[] = []

    const imageDocuments = documents.filter((item) =>
      (item.file_type || '').startsWith('image/') ||
      /\.(png|jpe?g|gif|webp|bmp)$/i.test(item.file_name)
    )

    imageDocuments.forEach((item) => {
      getDocumentFileBlob(item.id)
        .then((blob) => {
          if (!active) return
          const url = URL.createObjectURL(blob)
          urls.push(url)
          setImageUrls((previous) => ({ ...previous, [item.id]: url }))
        })
        .catch(() => {
          if (active) {
            setImageErrors((previous) =>
              previous.includes(item.id) ? previous : [...previous, item.id]
            )
          }
        })
    })

    return () => {
      active = false
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [documents])

  useEffect(() => {
    const overlayOpen =
      showModal || readingId !== null || previewImage !== null

    if (!overlayOpen) return

    const previousOverflow = document.body.style.overflow

    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return

      if (previewImage) {
        setPreviewImage(null)
      } else if (readingId !== null) {
        setReadingId(null)
        setReadLoading(false)
        setReadError('')
        setExtractedText('')
        setExtractedTitle('')
        setCharacterCount(0)
      } else if (showModal && !uploading) {
        setShowModal(false)
        setSelectedFile(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [showModal, readingId, previewImage, uploading])

  const openUploadModal = () => {
    setError('')
    setSelectedFile(null)
    setForm({
      title: '',
      category: '',
      expiry_date: '',
      notes: '',
    })
    setShowModal(true)
  }

  const closeUploadModal = () => {
    if (uploading) return

    setShowModal(false)
    setSelectedFile(null)
    setError('')
  }

  const handleUpload = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    if (uploading) return

    if (!selectedFile) {
      setError('Please select a document file.')
      return
    }

    const maxFileSize = 10 * 1024 * 1024

    if (selectedFile.size > maxFileSize) {
      setError('File size must not exceed 10 MB.')
      return
    }

    if (selectedFile.size === 0) {
      setError('The selected file is empty. Please choose another file.')
      return
    }

    if (!form.title.trim() || !form.category.trim()) {
      setError('Please enter a document title and select a category.')
      return
    }

    setUploading(true)
    setError('')

    const data = new FormData()

    data.append('file', selectedFile)
    data.append('title', form.title.trim())
    data.append('category', form.category.trim())
    data.append('expiry_date', form.expiry_date)
    data.append('notes', form.notes.trim())

    try {
      await uploadDocument(data)

      setShowModal(false)
      setSelectedFile(null)

      setForm({
        title: '',
        category: '',
        expiry_date: '',
        notes: '',
      })

      await loadDocuments()
    } catch (err: unknown) {
      setError(
        getErrorMessage(
          err,
          'Unable to upload document. Please try again.',
        ),
      )
    } finally {
      setUploading(false)
    }
  }

  const closeReader = () => {
    setReadingId(null)
    setReadLoading(false)
    setReadError('')
    setExtractedText('')
    setExtractedTitle('')
    setCharacterCount(0)
  }

  const handleDelete = async (id: number) => {
    if (deletingId !== null) return

    if (!window.confirm('Are you sure you want to delete this document?')) {
      return
    }

    setDeletingId(id)
    setError('')

    try {
      await deleteDocument(id)

      if (readingId === id) {
        closeReader()
      }

      if (previewImage?.id === id) {
        setPreviewImage(null)
      }

      setImageErrors((previous) =>
        previous.filter((imageId) => imageId !== id),
      )

      await loadDocuments()
    } catch {
      setError('Unable to delete document.')
    } finally {
      setDeletingId(null)
    }
  }

  const handleRead = async (document: Document) => {
    if (readLoading) return

    setReadingId(document.id)
    setReadLoading(true)
    setReadError('')
    setExtractedText('')
    setExtractedTitle(document.title)
    setCharacterCount(0)

    try {
      const result = await extractDocument(document.id)

      setExtractedText(result.extracted_text)
      setCharacterCount(result.character_count)

      if (!result.extracted_text.trim()) {
        setReadError(
          'No readable text was found. The file may contain no text, or OCR could not recognize the text.',
        )
      }
    } catch (err: unknown) {
      setReadError(
        getErrorMessage(
          err,
          'Unable to read this document. Please try again.',
        ),
      )
    } finally {
      setReadLoading(false)
    }
  }

  const filteredDocuments = documents.filter((document) =>
    `${document.title} ${document.category} ${document.file_name}`
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  )

  const formatSize = (bytes: number | null) => {
    if (bytes === null) return 'Unknown size'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const expiryStatus = (expiryDate: string | null) => {
    if (!expiryDate) return null

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const expiry = new Date(`${expiryDate}T00:00:00`)

    if (Number.isNaN(expiry.getTime())) return null

    const difference = Math.ceil(
      (expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
    )

    if (difference < 0) {
      return {
        label: 'Expired',
        style: 'text-red-400 bg-red-500/10',
      }
    }

    if (difference <= 30) {
      return {
        label: `Expires in ${difference} days`,
        style: 'text-amber-400 bg-amber-500/10',
      }
    }

    return {
      label: 'Valid',
      style: 'text-emerald-400 bg-emerald-500/10',
    }
  }

  const isImageFile = (document: Document) => {
    const extension =
      document.file_name.split('.').pop()?.toLowerCase() || ''

    const fileType = document.file_type?.toLowerCase() || ''

    return (
      ['png', 'jpg', 'jpeg', 'webp'].includes(extension) ||
      ['image/png', 'image/jpeg', 'image/webp'].includes(fileType)
    )
  }

  const canReadDocument = (document: Document) => {
    const extension =
      document.file_name.split('.').pop()?.toLowerCase() || ''

    const fileType = document.file_type?.toLowerCase() || ''

    return (
      ['pdf', 'txt', 'png', 'jpg', 'jpeg', 'webp'].includes(extension) ||
      fileType.includes('pdf') ||
      fileType.includes('text') ||
      fileType.startsWith('image/')
    )
  }

  const expiringCount = documents.filter((document) =>
    expiryStatus(document.expiry_date)?.label.startsWith('Expires in'),
  ).length

  const expiredCount = documents.filter(
    (document) => expiryStatus(document.expiry_date)?.label === 'Expired',
  ).length

  return (
    <main className="min-h-screen min-w-0 overflow-x-clip bg-[#080d18] px-3 py-4 text-white sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-7xl space-y-5 sm:space-y-8">

        <header className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-medium text-blue-400 sm:text-sm">
              LIFE ADMIN / DOCUMENTS
            </p>

            <h1 className="text-2xl font-bold sm:text-3xl">
              Document Manager
            </h1>

            <p className="mt-2 text-sm text-slate-400 sm:text-base">
              Store and organize your important documents.
            </p>
          </div>

          <button
            type="button"
            onClick={openUploadModal}
            className="flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold transition hover:bg-blue-500 sm:w-auto"
          >
            <Upload size={19} />
            Upload Document
          </button>
        </header>

        {error && !showModal && (
          <div
            role="alert"
            className="flex min-w-0 items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400 sm:p-4"
          >
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
        )}

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <div className="rounded-2xl border border-white/5 bg-[#111a2b] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-slate-400">Total Documents</p>
              <FolderOpen className="shrink-0 text-blue-400" size={21} />
            </div>

            <p className="mt-3 text-2xl font-bold sm:text-3xl">
              {documents.length}
            </p>
          </div>

          <div className="rounded-2xl border border-white/5 bg-[#111a2b] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-slate-400">Expiring Soon</p>
              <CalendarDays className="shrink-0 text-amber-400" size={21} />
            </div>

            <p className="mt-3 text-2xl font-bold sm:text-3xl">
              {expiringCount}
            </p>
          </div>

          <div className="rounded-2xl border border-white/5 bg-[#111a2b] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-slate-400">Expired Documents</p>
              <AlertCircle className="shrink-0 text-red-400" size={21} />
            </div>

            <p className="mt-3 text-2xl font-bold sm:text-3xl">
              {expiredCount}
            </p>
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-white/5 bg-[#111a2b] p-3 sm:p-5">
          <div className="mb-5 flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold sm:text-xl">
                Your Documents
              </h2>

              <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                Search and manage your uploaded files
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />

              <input
                aria-label="Search documents"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search documents..."
                className={`${inputClass} pl-10`}
              />
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center text-slate-400" role="status">
              Loading documents...
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="py-12 text-center sm:py-16">
              <FileText
                size={42}
                className="mx-auto mb-4 text-slate-600"
              />

              <h3 className="text-lg font-semibold">
                No documents found
              </h3>

              <p className="mt-2 px-2 text-sm text-slate-400">
                {search
                  ? 'Try another search term.'
                  : 'Upload a document to start building your document library.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredDocuments.map((document) => {
                const status = expiryStatus(document.expiry_date)
                const isImage = isImageFile(document)
                const canRead = canReadDocument(document)
                const isDeleting = deletingId === document.id

                return (
                  <article
                    key={document.id}
                    className="min-w-0 rounded-xl border border-white/10 p-3 transition hover:border-blue-500/30 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 sm:h-12 sm:w-12">
                        {isImage ? (
                          <ImageIcon className="text-blue-400" />
                        ) : (
                          <File className="text-blue-400" />
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={deletingId !== null}
                        onClick={() => handleDelete(document.id)}
                        className="flex min-h-10 min-w-10 items-center justify-center rounded-lg bg-red-500/10 p-2.5 text-red-400 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                        title="Delete document"
                        aria-label={`Delete ${document.title}`}
                      >
                        {isDeleting ? (
                          <Loader2 size={17} className="animate-spin" />
                        ) : (
                          <Trash2 size={17} />
                        )}
                      </button>
                    </div>

                    <h3 className="mt-4 break-words text-base font-semibold sm:text-lg">
                      {document.title}
                    </h3>

                    <p className="mt-1 break-words text-sm text-blue-400">
                      {document.category}
                    </p>

                    <p className="mt-3 break-all text-sm text-slate-400">
                      {document.file_name}
                    </p>

                    {isImage && (
                      <div className="mt-4">
                        {imageErrors.includes(document.id) ? (
                          <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-white/10 bg-[#080d18] text-slate-500 sm:h-48">
                            <ImageIcon size={32} />

                            <p className="mt-2 text-xs">
                              Unable to load image
                            </p>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPreviewImage(document)}
                            className="group relative w-full overflow-hidden rounded-xl border border-white/10 bg-[#080d18]"
                            aria-label={`Preview ${document.title}`}
                          >
                            <img
                              src={imageUrls[document.id]}
                              alt={document.title}
                              loading="lazy"
                              onError={() =>
                                setImageErrors((previous) =>
                                  previous.includes(document.id)
                                    ? previous
                                    : [...previous, document.id],
                                )
                              }
                              className="h-40 w-full object-contain transition duration-300 group-hover:scale-105 sm:h-48"
                            />

                            <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/30">
                              <Eye
                                size={28}
                                className="text-white opacity-0 transition group-hover:opacity-100"
                              />
                            </div>
                          </button>
                        )}

                        <p className="mt-2 text-center text-xs text-blue-400">
                          Tap image to view full size
                        </p>
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                      <span>{formatSize(document.file_size)}</span>

                      <span className="break-all">
                        {document.file_type || 'Unknown type'}
                      </span>
                    </div>

                    {document.expiry_date && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
                        <span className="text-xs text-slate-400">
                          Expires: {document.expiry_date}
                        </span>

                        {status && (
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs ${status.style}`}
                          >
                            {status.label}
                          </span>
                        )}
                      </div>
                    )}

                    {document.notes && (
                      <p className="mt-3 break-words text-xs text-slate-500">
                        {document.notes}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => handleRead(document)}
                      disabled={!canRead || readLoading}
                      className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-500/10 py-3 text-sm text-blue-400 transition hover:bg-blue-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {readLoading && readingId === document.id ? (
                        <>
                          <Loader2 size={17} className="animate-spin" />
                          Reading...
                        </>
                      ) : (
                        <>
                          <BookOpen size={17} />
                          {canRead ? 'Read Document' : 'Reading not supported'}
                        </>
                      )}
                    </button>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <p className="px-2 text-center text-xs text-slate-500">
          Life Admin stores document records and provides text extraction.
          Keep sensitive files protected and use secure access controls before
          deploying publicly.
        </p>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/70 p-2 sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !uploading
            ) {
              closeUploadModal()
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-modal-title"
            className="my-auto flex max-h-[calc(100dvh-16px)] w-full max-w-xl min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111a2b] sm:max-h-[calc(100dvh-32px)]"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 p-4 sm:p-5">
              <h2
                id="upload-modal-title"
                className="text-lg font-semibold sm:text-xl"
              >
                Upload Document
              </h2>

              <button
                type="button"
                onClick={closeUploadModal}
                disabled={uploading}
                className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg p-2 text-slate-400 transition hover:bg-white/5 hover:text-white disabled:opacity-50"
                aria-label="Close upload modal"
              >
                <X size={22} />
              </button>
            </div>

            <form
              onSubmit={handleUpload}
              className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5"
            >
              <div>
                <label
                  htmlFor="document-title"
                  className="mb-2 block text-sm text-slate-300"
                >
                  Document Title *
                </label>

                <input
                  id="document-title"
                  required
                  maxLength={150}
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                  placeholder="e.g. Insurance Policy"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="document-category"
                  className="mb-2 block text-sm text-slate-300"
                >
                  Category *
                </label>

                <select
                  id="document-category"
                  required
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  className={inputClass}
                >
                  <option value="">Select category</option>
                  <option value="Identity">Identity</option>
                  <option value="Finance">Finance</option>
                  <option value="Insurance">Insurance</option>
                  <option value="Education">Education</option>
                  <option value="Property">Property</option>
                  <option value="Medical">Medical</option>
                  <option value="Legal">Legal</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="document-file"
                  className="mb-2 block text-sm text-slate-300"
                >
                  Select File *
                </label>

                <input
                  id="document-file"
                  required
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.txt"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null
                    setSelectedFile(file)
                    setError(
                      file && file.size > 10 * 1024 * 1024
                        ? 'File size must not exceed 10 MB.'
                        : '',
                    )
                  }}
                  className="w-full min-w-0 rounded-xl border border-white/10 bg-[#080d18] px-3 py-3 text-sm text-slate-300 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-2 file:text-white sm:file:mr-4"
                />

                <p className="mt-2 text-xs text-slate-500">
                  PDF, images, Word, Excel or TXT. Maximum 10 MB.
                </p>

                {selectedFile && (
                  <p className="mt-2 break-all text-xs text-blue-400">
                    Selected: {selectedFile.name} ({formatSize(selectedFile.size)})
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="document-expiry"
                  className="mb-2 block text-sm text-slate-300"
                >
                  Expiry Date
                </label>

                <input
                  id="document-expiry"
                  type="date"
                  value={form.expiry_date}
                  onChange={(e) =>
                    setForm({ ...form, expiry_date: e.target.value })
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="document-notes"
                  className="mb-2 block text-sm text-slate-300"
                >
                  Notes
                </label>

                <textarea
                  id="document-notes"
                  rows={3}
                  maxLength={2000}
                  value={form.notes}
                  onChange={(e) =>
                    setForm({ ...form, notes: e.target.value })
                  }
                  placeholder="Additional details..."
                  className={`${inputClass} resize-y`}
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex min-w-0 items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400"
                >
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <span className="break-words">{error}</span>
                </div>
              )}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
                <button
                  type="button"
                  onClick={closeUploadModal}
                  disabled={uploading}
                  className="min-h-12 flex-1 rounded-xl bg-white/5 py-3 text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={uploading || !selectedFile || selectedFile.size > 10 * 1024 * 1024}
                  className="min-h-12 flex-1 rounded-xl bg-blue-600 py-3 font-semibold transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {uploading ? 'Uploading...' : 'Upload Document'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {readingId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reader-title"
            className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111a2b]"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 p-4 sm:p-5">
              <div className="min-w-0">
                <h2 id="reader-title" className="text-lg font-semibold sm:text-xl">
                  Document Reader
                </h2>

                <p className="mt-1 break-words text-xs text-slate-400 sm:text-sm">
                  {extractedTitle}
                </p>
              </div>

              <button
                type="button"
                onClick={closeReader}
                className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg p-2 text-slate-400 transition hover:bg-white/5 hover:text-white"
                aria-label="Close reader"
              >
                <X size={22} />
              </button>
            </div>

            <div className="min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5">
              {readLoading ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                  <Loader2 size={32} className="mb-4 animate-spin" />
                  <p>Extracting document text...</p>
                </div>
              ) : readError ? (
                <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-300 sm:p-4">
                  <AlertCircle size={20} className="mt-0.5 shrink-0" />
                  <p className="break-words">{readError}</p>
                </div>
              ) : (
                <>
                  <p className="mb-4 text-xs text-slate-400">
                    Extracted characters: {characterCount}
                  </p>

                  <pre className="break-words whitespace-pre-wrap rounded-xl bg-[#080d18] p-3 font-sans text-sm leading-7 text-slate-200 sm:p-5">
                    {extractedText}
                  </pre>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {previewImage && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-2 sm:p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="image-preview-title"
            className="max-h-[94dvh] w-full max-w-5xl overflow-hidden rounded-2xl border border-white/10 bg-[#111a2b] p-3 sm:p-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="image-preview-title"
                  className="truncate text-base font-semibold sm:text-lg"
                >
                  {previewImage.title}
                </h2>

                <p className="mt-1 break-all text-xs text-slate-400">
                  {previewImage.file_name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg p-2 text-slate-400 transition hover:text-white"
                aria-label="Close image preview"
              >
                <X size={24} />
              </button>
            </div>

            {imageErrors.includes(previewImage.id) ? (
              <div className="flex h-64 flex-col items-center justify-center text-red-400">
                <AlertCircle size={32} />
                <p className="mt-3">Unable to load this image.</p>
              </div>
            ) : (
              <img
                src={imageUrls[previewImage.id]}
                alt={previewImage.title}
                onError={() =>
                  setImageErrors((previous) =>
                    previous.includes(previewImage.id)
                      ? previous
                      : [...previous, previewImage.id],
                  )
                }
                className="max-h-[78dvh] w-full rounded-lg object-contain"
              />
            )}
          </div>
        </div>
      )}
    </main>
  )
}

export default Documents

