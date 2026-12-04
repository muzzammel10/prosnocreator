/* === Fee Summary Logic Start === */

// ১. ট্যাব লোড হলে ক্লাস এবং সাল সেটআপ করা
function initFeeSummary() {
    // সাল লোড
    const yearSelect = document.getElementById('fsYear');
    yearSelect.innerHTML = years.map(y => `<option value="${y}" ${y === currentYear ? 'selected' : ''}>${toBengaliNumber(y)}</option>`).join('');

    // ক্লাস চেকবক্স লোড
    const classDiv = document.getElementById('fsClassCheckboxes');
    const classesForYear = classes.filter(c => c.year === currentYear);
    
    classDiv.innerHTML = classesForYear.map(cls => `
        <label style="cursor: pointer;">
            <input type="checkbox" name="fsClass" value="${cls.id}" checked> ${cls.name}
        </label>
    `).join('');
}

// ২. সব সিলেক্ট/আনসিলেক্ট ফাংশন
function toggleFsClasses(checked) {
    document.querySelectorAll('input[name="fsClass"]').forEach(cb => cb.checked = checked);
}

// ৩. মূল হিসাব ফাংশন
async function calculateFeeSummary() {
    const btn = event.target;
    const originalText = btn.innerHTML;
    btn.disabled = true; 
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> হিসাব হচ্ছে...';

    const selectedYear = parseInt(document.getElementById('fsYear').value);
    const selectedMonth = document.getElementById('fsMonth').value; // 'all' or specific month name
    
    // সিলেক্ট করা ক্লাস আইডি নেওয়া
    const selectedClassIds = Array.from(document.querySelectorAll('input[name="fsClass"]:checked')).map(cb => cb.value);

    if (selectedClassIds.length === 0) {
        alert("অনুগ্রহ করে অন্তত একটি ক্লাস নির্বাচন করুন।");
        btn.disabled = false; btn.innerHTML = originalText;
        return;
    }

    try {
        // A. টার্গেট (Demand) ক্যালকুলেশন
        // ----------------------------------
        let totalDemand = 0;
        let classWiseStats = {}; // { classId: { demand: 0, collected: 0 } }

        // সিলেক্ট করা ক্লাসের স্টুডেন্টদের ফিল্টার করি
        const targetStudents = students.filter(s => selectedClassIds.includes(s.class));

        // ক্লাস অবজেক্ট তৈরি করা রিপোর্ট স্টোর করার জন্য
        selectedClassIds.forEach(id => {
            classWiseStats[id] = { demand: 0, collected: 0, name: getClassNameById(id) };
        });

        targetStudents.forEach(std => {
            // ১. ছাত্রের নিজস্ব মাসিক বেতন বা ক্লাসের ডিফল্ট বেতন বের করা
            let monthlyRate = 0;
            if (std.monthlyFee !== undefined && std.monthlyFee !== null && std.monthlyFee !== "") {
                monthlyRate = parseFloat(std.monthlyFee);
            } else {
                const cls = classes.find(c => c.id === std.class);
                monthlyRate = cls && cls.monthlyFee ? parseFloat(cls.monthlyFee) : 0;
            }

            // ২. মাস অনুযায়ী গুণ করা
            let multiplier = 1;
            if (selectedMonth === 'all') {
                multiplier = 12; // পুরো বছরের জন্য ১২ গুণ
            }
            
            const studentTotalDemand = monthlyRate * multiplier;

            // ৩. গ্লোবাল এবং ক্লাস ওয়াইজ যোগ করা
            totalDemand += studentTotalDemand;
            if (classWiseStats[std.class]) {
                classWiseStats[std.class].demand += studentTotalDemand;
            }
        });

        // B. কালেকশন (Collected) ক্যালকুলেশন (ডাটাবেস থেকে)
        // ----------------------------------
        let query = db.collection('fees')
            .where('madrasaId', '==', currentMadrasaId)
            .where('year', '==', selectedYear)
            .where('status', '==', 'paid');

        // যদি নির্দিষ্ট মাস হয়
        if (selectedMonth !== 'all') {
            query = query.where('month', '==', selectedMonth);
        }
        // নোট: Firestore 'in' query তে সর্বোচ্চ ১০টা ভ্যালু সাপোর্ট করে। 
        // তাই আমরা ক্লাস ফিল্টার এখানে না দিয়ে, ডাটা এনে JS এ ফিল্টার করব যদি ১০ এর বেশি ক্লাস থাকে।
        
        const snapshot = await query.get();
        let totalCollected = 0;

        snapshot.docs.forEach(doc => {
            const data = doc.data();
            // চেক করি এই ফি রেকর্ডটি সিলেক্ট করা ক্লাসের কিনা
            if (selectedClassIds.includes(data.classId)) {
                const amount = parseFloat(data.amount) || 0;
                totalCollected += amount;
                
                if (classWiseStats[data.classId]) {
                    classWiseStats[data.classId].collected += amount;
                }
            }
        });

        // C. UI আপডেট
        // ----------------------------------
        const totalDue = totalDemand - totalCollected;

        document.getElementById('fsTotalDemand').innerText = toBengaliNumber(totalDemand) + ' ৳';
        document.getElementById('fsTotalCollected').innerText = toBengaliNumber(totalCollected) + ' ৳';
        document.getElementById('fsTotalDue').innerText = toBengaliNumber(totalDue) + ' ৳';

        // টেবিল রেন্ডার
        const tbody = document.getElementById('fsDetailsTable');
        tbody.innerHTML = '';

        Object.values(classWiseStats).forEach(stat => {
            const due = stat.demand - stat.collected;
            const percentage = stat.demand > 0 ? ((stat.collected / stat.demand) * 100).toFixed(0) : 0;
            
            // আদায়ের হারের কালার
            let pColor = 'red';
            if(percentage >= 80) pColor = 'green';
            else if(percentage >= 50) pColor = 'orange';

            tbody.innerHTML += `
                <tr>
                    <td>${stat.name}</td>
                    <td style="text-align: right;">${toBengaliNumber(stat.demand)}</td>
                    <td style="text-align: right; color: green; font-weight:bold;">${toBengaliNumber(stat.collected)}</td>
                    <td style="text-align: right; color: red; font-weight:bold;">${toBengaliNumber(due)}</td>
                    <td style="text-align: center; color: ${pColor}; font-weight:bold;">${toBengaliNumber(percentage)}%</td>
                </tr>
            `;
        });

        document.getElementById('fsResultArea').classList.remove('hidden');

    } catch (e) {
        console.error(e);
        alert("হিসাব করতে সমস্যা হয়েছে: " + e.message);
    } finally {
        btn.disabled = false; 
        btn.innerHTML = originalText;
    }
}
/* === Fee Summary Logic End === */