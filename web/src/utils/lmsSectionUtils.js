export const formatLmsDate = (dateStr) => {
    if (!dateStr) return '';
    try {
        const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
        if (Number.isNaN(d.getTime())) return String(dateStr);
        return d.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    } catch {
        return String(dateStr);
    }
};

/**
 * Group explicit LMS sections and class materials into ordered Topic + Date sections.
 *
 * @param {Array} sections - Explicit ClassLmsSection records from backend
 * @param {Array} materials - Filtered ClassMaterial records
 * @param {Object} options
 * @param {'newest'|'oldest'} options.sortOrder - Sort direction by section date
 * @param {boolean} options.includeEmptySections - True for Teacher's Admin, false for Students when filtering
 */
export const buildLmsSectionGroups = (
    sections = [],
    materials = [],
    { sortOrder = 'newest', includeEmptySections = true } = {}
) => {
    const groupMap = new Map();

    // 1. Seed with explicit sections
    sections.forEach((sec) => {
        groupMap.set(`sec-${sec.id}`, {
            key: `sec-${sec.id}`,
            id: sec.id,
            class_id: sec.class_id || null,
            isExplicit: true,
            topic: sec.topic || 'Untitled Topic',
            section_date: sec.section_date || '',
            description: sec.description || '',
            sort_order: sec.sort_order || 0,
            price: parseFloat(sec.price) || 0,
            online_access_mode: sec.online_access_mode || 'class_default',
            physical_access_mode: sec.physical_access_mode || 'class_default',
            effective_access_mode: sec.effective_access_mode || null,
            is_purchased: Boolean(sec.is_purchased),
            is_pending_approval: Boolean(sec.is_pending_approval),
            is_rejected: Boolean(sec.is_rejected),
            purchase_approval_status: sec.purchase_approval_status || null,
            purchase: sec.purchase || null,
            can_buy: sec.can_buy !== undefined ? Boolean(sec.can_buy) : true,
            created_at: sec.created_at || '',
            materials: [],
        });
    });

    // 2. Attach materials to explicit sections or virtual Topic+Date groups
    materials.forEach((mat) => {
        if (mat.section_id && groupMap.has(`sec-${mat.section_id}`)) {
            groupMap.get(`sec-${mat.section_id}`).materials.push(mat);
            return;
        }

        const topicLabel = (mat.topic || '').trim();
        const dateLabel = mat.material_date ? String(mat.material_date).slice(0, 10) : '';

        if (topicLabel || dateLabel) {
            const vKey = `virtual-${topicLabel.toLowerCase()}__${dateLabel}`;
            if (!groupMap.has(vKey)) {
                groupMap.set(vKey, {
                    key: vKey,
                    id: null,
                    isExplicit: false,
                    topic: topicLabel || 'Session Materials',
                    section_date: dateLabel,
                    description: '',
                    sort_order: 0,
                    created_at: mat.created_at || '',
                    materials: [],
                });
            }
            groupMap.get(vKey).materials.push(mat);
            return;
        }

        const generalKey = 'general';
        if (!groupMap.has(generalKey)) {
            groupMap.set(generalKey, {
                key: generalKey,
                id: null,
                isExplicit: false,
                topic: 'General Materials',
                section_date: '',
                description: 'Materials not assigned to a specific topic or date yet',
                sort_order: 9999,
                created_at: '',
                materials: [],
            });
        }
        groupMap.get(generalKey).materials.push(mat);
    });

    let groups = Array.from(groupMap.values());

    if (!includeEmptySections) {
        groups = groups.filter((g) => g.materials.length > 0);
    }

    groups.sort((a, b) => {
        if (a.key === 'general' && b.key !== 'general') return 1;
        if (b.key === 'general' && a.key !== 'general') return -1;

        const dateA = a.section_date || '';
        const dateB = b.section_date || '';
        if (dateA && dateB && dateA !== dateB) {
            return sortOrder === 'oldest'
                ? dateA.localeCompare(dateB)
                : dateB.localeCompare(dateA);
        }
        if (dateA && !dateB) return -1;
        if (!dateA && dateB) return 1;

        return sortOrder === 'oldest'
            ? String(a.created_at || '').localeCompare(String(b.created_at || ''))
            : String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });

    return groups;
};
