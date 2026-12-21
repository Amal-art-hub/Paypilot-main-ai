import { useEffect, useState, type FormEvent } from 'react';
import ConfirmDialog from '../../components/ConfirmDialog';
import { apiRequest } from '../../lib/api';

interface LeaveTypeItem {
  id: string;
  companyId: string;
  name: string;
  code: string;
  annualQuota: number;
  isPaid: boolean;
  description?: string;
}

export default function HrLeavesPage() {
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Add / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<LeaveTypeItem | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [annualQuota, setAnnualQuota] = useState('12');
  const [isPaid, setIsPaid] = useState(true);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Delete ConfirmDialog state
  const [deleteTarget, setDeleteTarget] = useState<LeaveTypeItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    apiRequest<{ leaveTypes: LeaveTypeItem[] }>('/leaves/types')
      .then((res) => {
        if (active && Array.isArray(res?.leaveTypes)) {
          setLeaveTypes(res.leaveTypes);
        }
      })
      .catch((err) => {
        if (active)
          setError(err instanceof Error ? err.message : 'Failed to load leave categories');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditingType(null);
    setName('');
    setCode('');
    setAnnualQuota('12');
    setIsPaid(true);
    setDescription('');
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: LeaveTypeItem) => {
    setEditingType(item);
    setName(item.name);
    setCode(item.code);
    setAnnualQuota(String(item.annualQuota));
    setIsPaid(item.isPaid);
    setDescription(item.description || '');
    setModalError(null);
    setModalOpen(true);
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiRequest<{ leaveTypes: LeaveTypeItem[]; createdCount: number }>(
        '/leaves/types/seed-defaults',
        { method: 'POST' },
      );
      setLeaveTypes(res.leaveTypes);
      setSuccess(
        res.createdCount > 0
          ? `Added ${res.createdCount} default leave categories.`
          : 'All default leave categories already exist.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load default categories');
    } finally {
      setSeeding(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    setSuccess(null);

    const payload = {
      name: name.trim(),
      code: code.trim().toUpperCase(),
      annualQuota: isPaid ? Number(annualQuota) || 0 : 0,
      isPaid,
      description: description.trim(),
    };

    try {
      if (editingType) {
        const res = await apiRequest<{ leaveType: LeaveTypeItem }>(
          `/leaves/types/${editingType.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify(payload),
          },
        );
        setLeaveTypes((prev) =>
          prev.map((item) => (item.id === res.leaveType.id ? res.leaveType : item)),
        );
        setSuccess(`Updated leave category "${res.leaveType.name}".`);
      } else {
        const res = await apiRequest<{ leaveType: LeaveTypeItem }>('/leaves/types', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setLeaveTypes((prev) => [...prev, res.leaveType]);
        setSuccess(`Created leave category "${res.leaveType.name}".`);
      }
      setModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save leave category');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    setSuccess(null);

    try {
      await apiRequest<{ message: string }>(`/leaves/types/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      setLeaveTypes((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setSuccess(`Deleted leave category "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete leave category');
    } finally {
      setDeleting(false);
    }
  };

  const paidCount = leaveTypes.filter((t) => t.isPaid).length;
  const unpaidCount = leaveTypes.length - paidCount;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Leave Management</h1>
          <p className="text-sm text-gray-500 mt-1">
            Configure paid and unpaid leave categories for your company before employees apply for
            leave.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedDefaults()}
            className="px-3.5 py-2 rounded-xl border border-[#0E836C] text-[#0E836C] hover:bg-emerald-50 disabled:opacity-60 text-xs font-semibold cursor-pointer transition"
          >
            {seeding ? 'Loading...' : 'Load Default Categories'}
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl bg-[#0E836C] hover:bg-[#0B6B58] text-white text-xs font-semibold cursor-pointer shadow-xs transition"
          >
            + Add Category
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Total Leave Categories</p>
          <p className="text-2xl font-bold text-gray-900 mt-2">
            {loading ? '—' : leaveTypes.length}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">Configured for your company</p>
        </div>
        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Paid Categories</p>
          <p className="text-2xl font-bold text-[#0E836C] mt-2">{loading ? '—' : paidCount}</p>
          <p className="text-[11px] text-gray-400 mt-1">No salary deduction</p>
        </div>
        <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-xs">
          <p className="text-xs font-medium text-gray-500">Unpaid / LOP Categories</p>
          <p className="text-2xl font-bold text-red-600 mt-2">{loading ? '—' : unpaidCount}</p>
          <p className="text-[11px] text-gray-400 mt-1">Counted as Loss of Pay in payroll</p>
        </div>
      </div>

      {/* Banners */}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#0E836C]">
          {success}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {/* Leave Categories Table */}
      <div className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-900">Leave Categories</h2>
        </div>

        {loading ? (
          <p className="p-8 text-center text-xs text-gray-400">Loading leave categories...</p>
        ) : leaveTypes.length === 0 ? (
          <div className="p-10 text-center text-xs text-gray-500 space-y-3">
            <p>No leave categories configured yet.</p>
            <p className="text-gray-400">
              Click <strong>Load Default Categories</strong> to quickly add Casual, Sick, Earned,
              and Unpaid (LOP) leaves.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Annual Quota</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {leaveTypes.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/70">
                    <td className="px-5 py-3.5 font-semibold text-gray-900">{item.name}</td>
                    <td className="px-5 py-3.5 font-mono text-gray-600">{item.code}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          item.isPaid ? 'bg-emerald-50 text-[#0E836C]' : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {item.isPaid ? 'Paid' : 'Unpaid (LOP)'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-gray-800">
                      {item.isPaid ? `${item.annualQuota} days / year` : 'Unlimited (Unpaid)'}
                    </td>
                    <td className="px-5 py-3.5 text-gray-500 max-w-xs truncate">
                      {item.description || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(item);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Leave Category Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900">
              {editingType ? 'Edit Leave Category' : 'Add Leave Category'}
            </h2>
            <p className="text-xs text-gray-500 mt-1 mb-4">
              Define leave quota and whether this category is paid or unpaid (Loss of Pay).
            </p>

            {modalError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Category Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Casual Leave"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Code *</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. CL"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#F8FAFC] border border-gray-200 px-3.5 py-3">
                <div>
                  <p className="text-xs font-semibold text-gray-800">Paid Leave</p>
                  <p className="text-[11px] text-gray-500">
                    Uncheck for Unpaid / Loss of Pay (LOP) leave
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={isPaid}
                  onChange={(e) => setIsPaid(e.target.checked)}
                  className="w-4 h-4 accent-[#0E836C] cursor-pointer"
                />
              </div>

              {isPaid && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Annual Quota (Days / Year) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    required
                    value={annualQuota}
                    onChange={(e) => setAnnualQuota(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short policy note..."
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#0E836C]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#0E836C] hover:bg-[#0B6B58] disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
                >
                  {saving ? 'Saving...' : editingType ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Leave Category?"
        message={`Are you sure you want to delete "${deleteTarget?.name || ''}"?`}
        confirmLabel="Delete Category"
        variant="danger"
        loading={deleting}
        error={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
