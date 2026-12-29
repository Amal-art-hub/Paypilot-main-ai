import { useEffect, useState, type FormEvent } from 'react';
import ConfirmDialog from '../../components/ConfirmDialog';
import { apiRequest } from '../../lib/api';

interface DesignationItem {
  id: string;
  companyId: string;
  title: string;
  code?: string;
  level?: string;
  description?: string;
  employeeCount: number;
  createdAt: string;
}

export default function DesignationsPage() {
  const [designations, setDesignations] = useState<DesignationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<DesignationItem | null>(null);
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [level, setLevel] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const [deletingItem, setDeletingItem] = useState<DesignationItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // GET /designations -> initial list for the table
  useEffect(() => {
    let active = true;

    apiRequest<{ designations: DesignationItem[] }>('/designations')
      .then((res) => {
        if (active && Array.isArray(res?.designations)) {
          setDesignations(res.designations);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load designations');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // resets modal form for a new designation
  const openCreateModal = () => {
    setEditingItem(null);
    setTitle('');
    setCode('');
    setLevel('');
    setDescription('');
    setError(null);
    setIsModalOpen(true);
  };

  // pre-fills modal form with the selected designation
  const openEditModal = (item: DesignationItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setCode(item.code ?? '');
    setLevel(item.level ?? '');
    setDescription(item.description ?? '');
    setError(null);
    setIsModalOpen(true);
  };

  // PATCH /designations/:id when editing, POST /designations when creating
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      if (editingItem) {
        const res = await apiRequest<{ designation: DesignationItem }>(
          `/designations/${editingItem.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ title, code, level, description }),
          },
        );
        setDesignations((prev) => prev.map((d) => (d.id === editingItem.id ? res.designation : d)));
        setSuccess(`Designation "${res.designation.title}" updated.`);
      } else {
        const res = await apiRequest<{ designation: DesignationItem }>('/designations', {
          method: 'POST',
          body: JSON.stringify({ title, code, level, description }),
        });
        setDesignations((prev) => [res.designation, ...prev]);
        setSuccess(`Designation "${res.designation.title}" created.`);
      }
      setIsModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save designation');
    } finally {
      setSaving(false);
    }
  };

  const openDeleteDialog = (item: DesignationItem) => {
    setDeleteError(null);
    setDeletingItem(item);
  };

  // DELETE /designations/:id -> removes designation from table
  const confirmDelete = async () => {
    if (!deletingItem) return;

    setDeleting(true);
    setDeleteError(null);
    setSuccess(null);

    try {
      const res = await apiRequest<{ message: string }>(`/designations/${deletingItem.id}`, {
        method: 'DELETE',
      });
      setDesignations((prev) => prev.filter((d) => d.id !== deletingItem.id));
      setSuccess(res.message);
      setDeletingItem(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete designation');
    } finally {
      setDeleting(false);
    }
  };

  const totalAssigned = designations.reduce((sum, d) => sum + d.employeeCount, 0);

  return (
    <div>
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Designations</h1>
          <p className="text-sm text-gray-500 mt-1">
            Standardize job titles and career levels across your organization.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
        >
          + Add Designation
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Total Designations</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">
            {loading ? '—' : String(designations.length).padStart(2, '0')}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Assigned Employees</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">{loading ? '—' : totalAssigned}</p>
        </div>
      </div>

      {/* Feedback Banners */}
      {success && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#0E836C]">
          {success}
        </div>
      )}
      {error && !isModalOpen && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {/* Designations Table */}
      <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-xs text-gray-400">Loading designations...</p>
        ) : designations.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-gray-800">No designations created yet</p>
            <p className="text-xs text-gray-500 mt-1 mb-4">
              Create official job titles (e.g., Software Engineer, Tech Lead) to use in employee
              forms.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold cursor-pointer"
            >
              + Create First Designation
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <th className="px-5 py-3.5">Title</th>
                  <th className="px-5 py-3.5">Code</th>
                  <th className="px-5 py-3.5">Level</th>
                  <th className="px-5 py-3.5">Description</th>
                  <th className="px-5 py-3.5">Employees</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {designations.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/70 transition">
                    <td className="px-5 py-3.5 font-semibold text-gray-900">{item.title}</td>
                    <td className="px-5 py-3.5 text-gray-500">{item.code || '—'}</td>
                    <td className="px-5 py-3.5 text-gray-500">{item.level || '—'}</td>
                    <td className="px-5 py-3.5 text-gray-500 max-w-xs truncate">
                      {item.description || '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#0E836C]">
                        {item.employeeCount}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openDeleteDialog(item)}
                        className="px-3 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-600 cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900 mb-1">
              {editingItem ? 'Edit Designation' : 'Create Designation'}
            </h2>
            <p className="text-xs text-gray-500 mb-5">
              {editingItem
                ? 'Update job title details across your organization.'
                : 'Add a standardized job title for employee assignment.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Designation Title *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Senior Software Engineer"
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g. SSE-L3"
                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Level (Optional)
                  </label>
                  <input
                    type="text"
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    placeholder="e.g. Senior / L3"
                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Leads technical design and mentors junior engineers"
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
                >
                  {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Designation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Interactive Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deletingItem)}
        title="Delete Designation?"
        message={
          deletingItem
            ? `Are you sure you want to delete "${deletingItem.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Designation"
        variant="danger"
        loading={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          setDeletingItem(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
