/**
 * LaundryDesk Storage Layer
 * All data access, seed generation, and financial calculations live here so
 * localStorage can later be swapped for Supabase without changing UI modules.
 */
window.LaundryDesk = window.LaundryDesk || {};

(function (LD) {
  const STORAGE_KEY = 'laundrydesk_data_v1';

  function daysAgo(n) {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().split('T')[0];
  }

  function daysFromNow(n) {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d.toISOString().split('T')[0];
  }

  function createSeedData() {
    const pgs = [
      {
        id: 'pg-1',
        name: 'Greenview Residency PG',
        address: 'Plot 42, Sector 15, Rohini, New Delhi',
        contactPerson: 'Rajesh Sharma',
        contactNumber: '+91 98112 44501',
        notes: 'Pickup every Monday, Wednesday & Friday at 8:30 AM. Gate pass required for delivery van.',
        status: 'active',
        accent: 'linear-gradient(135deg, #4338CA 0%, #7C3AED 100%)',
        createdAt: daysAgo(120)
      },
      {
        id: 'pg-2',
        name: 'Sunrise Boys Hostel & PG',
        address: '19/B, Vijay Nagar, North Campus, Delhi',
        contactPerson: 'Vikram Mehta',
        contactNumber: '+91 98710 66219',
        notes: 'High volume on weekends. Warden prefers consolidated room-wise tags.',
        status: 'active',
        accent: 'linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)',
        createdAt: daysAgo(95)
      },
      {
        id: 'pg-3',
        name: 'Orchid Girls PG',
        address: 'Block C-14, Pitampura, New Delhi',
        contactPerson: 'Sunita Verma',
        contactNumber: '+91 99104 33890',
        notes: 'Delicate wash requested for kurtis and ethnic wear. Evening delivery between 6 PM - 8 PM.',
        status: 'active',
        accent: 'linear-gradient(135deg, #E11D48 0%, #FB7185 100%)',
        createdAt: daysAgo(78)
      },
      {
        id: 'pg-4',
        name: 'MetroNest Executive PG',
        address: '88, Model Town Phase 2, New Delhi',
        contactPerson: 'Arvind Kapoor',
        contactNumber: '+91 98108 77341',
        notes: 'Working professionals — steam ironing preferred for formal shirts and trousers.',
        status: 'active',
        accent: 'linear-gradient(135deg, #EA580C 0%, #F59E0B 100%)',
        createdAt: daysAgo(50)
      }
    ];

    const pricing = {
      'pg-1': [
        { id: 'pr-101', name: 'Shirt', price: 10, active: true },
        { id: 'pr-102', name: 'T-Shirt', price: 10, active: true },
        { id: 'pr-103', name: 'Pants', price: 15, active: true },
        { id: 'pr-104', name: 'Jeans', price: 20, active: true },
        { id: 'pr-105', name: 'Bedsheet', price: 30, active: true },
        { id: 'pr-106', name: 'Towel', price: 12, active: true },
        { id: 'pr-107', name: 'Hoodie / Jacket', price: 35, active: true },
        { id: 'pr-108', name: 'Blanket', price: 80, active: true },
        { id: 'pr-109', name: 'Pillow Cover', price: 8, active: true }
      ],
      'pg-2': [
        { id: 'pr-201', name: 'Shirt', price: 12, active: true },
        { id: 'pr-202', name: 'T-Shirt', price: 12, active: true },
        { id: 'pr-203', name: 'Pants', price: 18, active: true },
        { id: 'pr-204', name: 'Jeans', price: 22, active: true },
        { id: 'pr-205', name: 'Bedsheet', price: 35, active: true },
        { id: 'pr-206', name: 'Towel', price: 15, active: true },
        { id: 'pr-207', name: 'Hoodie / Jacket', price: 40, active: true },
        { id: 'pr-208', name: 'Blanket', price: 90, active: true }
      ],
      'pg-3': [
        { id: 'pr-301', name: 'Top / Kurti', price: 15, active: true },
        { id: 'pr-302', name: 'T-Shirt', price: 12, active: true },
        { id: 'pr-303', name: 'Jeans / Leggings', price: 20, active: true },
        { id: 'pr-304', name: 'Dupatta / Scarf', price: 10, active: true },
        { id: 'pr-305', name: 'Bedsheet', price: 35, active: true },
        { id: 'pr-306', name: 'Towel', price: 15, active: true },
        { id: 'pr-307', name: 'Sweater / Cardigan', price: 40, active: true },
        { id: 'pr-308', name: 'Blanket', price: 85, active: true }
      ],
      'pg-4': [
        { id: 'pr-401', name: 'Formal Shirt', price: 18, active: true },
        { id: 'pr-402', name: 'T-Shirt', price: 15, active: true },
        { id: 'pr-403', name: 'Formal Trousers', price: 25, active: true },
        { id: 'pr-404', name: 'Jeans', price: 28, active: true },
        { id: 'pr-405', name: 'Blazer (Dry Clean)', price: 120, active: true },
        { id: 'pr-406', name: 'Bedsheet', price: 45, active: true },
        { id: 'pr-407', name: 'Towel', price: 18, active: true },
        { id: 'pr-408', name: 'Blanket', price: 110, active: true }
      ]
    };

    const customers = [
      { id: 'cust-1', name: 'Aarav Bansal', room: '104-A', phone: '9811402210', pgId: 'pg-1', joiningDate: daysAgo(85), notes: 'Prefers folded shirts.' },
      { id: 'cust-2', name: 'Rohan Kulkarni', room: '202-B', phone: '9873214509', pgId: 'pg-1', joiningDate: daysAgo(74), notes: 'Pays via UPI every Sunday.' },
      { id: 'cust-3', name: 'Siddharth Nair', room: '209-A', phone: '9818903344', pgId: 'pg-1', joiningDate: daysAgo(62), notes: 'No starch on cotton shirts.' },
      { id: 'cust-4', name: 'Karan Malhotra', room: '305', phone: '9958112203', pgId: 'pg-1', joiningDate: daysAgo(45), notes: '' },
      { id: 'cust-5', name: 'Devansh Tiwari', room: '112', phone: '9717604481', pgId: 'pg-1', joiningDate: daysAgo(30), notes: 'Heavy bedsheet wash monthly.' },

      { id: 'cust-6', name: 'Aditya Chauhan', room: 'G-04', phone: '9899321105', pgId: 'pg-2', joiningDate: daysAgo(90), notes: 'Regular weekly bundle.' },
      { id: 'cust-7', name: 'Harshvardhan Joshi', room: '108', phone: '9810772340', pgId: 'pg-2', joiningDate: daysAgo(66), notes: '' },
      { id: 'cust-8', name: 'Pranav Deshmukh', room: '214', phone: '9911887432', pgId: 'pg-2', joiningDate: daysAgo(58), notes: 'Remind for pending dues on 1st.' },
      { id: 'cust-9', name: 'Nikhil Rawat', room: '301-A', phone: '9871550923', pgId: 'pg-2', joiningDate: daysAgo(40), notes: '' },
      { id: 'cust-10', name: 'Yash Aggarwal', room: '309-B', phone: '9818234098', pgId: 'pg-2', joiningDate: daysAgo(21), notes: 'New resident.' },

      { id: 'cust-11', name: 'Ananya Gupta', room: '102', phone: '9811904412', pgId: 'pg-3', joiningDate: daysAgo(70), notes: 'Separate white clothes.' },
      { id: 'cust-12', name: 'Meera Iyer', room: '205', phone: '9871223980', pgId: 'pg-3', joiningDate: daysAgo(55), notes: 'Softener requested.' },
      { id: 'cust-13', name: 'Riya Saxena', room: '211', phone: '9958901277', pgId: 'pg-3', joiningDate: daysAgo(48), notes: '' },
      { id: 'cust-14', name: 'Kavya Sharma', room: '304', phone: '9891445520', pgId: 'pg-3', joiningDate: daysAgo(29), notes: 'Pays monthly via Bank Transfer.' },
      { id: 'cust-15', name: 'Sneha Bedi', room: '310', phone: '9711809321', pgId: 'pg-3', joiningDate: daysAgo(15), notes: '' },

      { id: 'cust-16', name: 'Manish Khanna', room: '401', phone: '9810348901', pgId: 'pg-4', joiningDate: daysAgo(46), notes: 'Hanger delivery for formal shirts.' },
      { id: 'cust-17', name: 'Gaurav Bhatia', room: '406', phone: '9811776502', pgId: 'pg-4', joiningDate: daysAgo(35), notes: 'Express 24hr preference.' },
      { id: 'cust-18', name: 'Tanvi Arora', room: '502', phone: '9873908711', pgId: 'pg-4', joiningDate: daysAgo(19), notes: '' }
    ];

    function buildOrder(id, custId, pgId, recDaysAgo, delOffset, status, items, notes) {
      const enriched = items.map(it => ({
        name: it.name,
        qty: it.qty,
        unitPrice: it.unitPrice,
        total: it.qty * it.unitPrice
      }));
      const totalAmount = enriched.reduce((s, it) => s + it.total, 0);
      const totalItems = enriched.reduce((s, it) => s + it.qty, 0);
      return {
        id,
        customerId: custId,
        pgId,
        dateReceived: daysAgo(recDaysAgo),
        expectedDelivery: recDaysAgo - delOffset >= 0 ? daysAgo(recDaysAgo - delOffset) : daysFromNow(delOffset - recDaysAgo),
        items: enriched,
        totalItems,
        totalAmount,
        status,
        notes: notes || ''
      };
    }

    const orders = [
      buildOrder('LD-1001', 'cust-1', 'pg-1', 26, 2, 'Delivered', [{ name: 'Shirt', qty: 5, unitPrice: 10 }, { name: 'Pants', qty: 3, unitPrice: 15 }, { name: 'Bedsheet', qty: 1, unitPrice: 30 }], 'Regular wash'),
      buildOrder('LD-1002', 'cust-6', 'pg-2', 25, 2, 'Delivered', [{ name: 'Shirt', qty: 4, unitPrice: 12 }, { name: 'Jeans', qty: 2, unitPrice: 22 }, { name: 'T-Shirt', qty: 5, unitPrice: 12 }], ''),
      buildOrder('LD-1003', 'cust-11', 'pg-3', 23, 2, 'Delivered', [{ name: 'Top / Kurti', qty: 6, unitPrice: 15 }, { name: 'Jeans / Leggings', qty: 3, unitPrice: 20 }, { name: 'Bedsheet', qty: 2, unitPrice: 35 }], 'Mild detergent'),
      buildOrder('LD-1004', 'cust-16', 'pg-4', 21, 2, 'Delivered', [{ name: 'Formal Shirt', qty: 6, unitPrice: 18 }, { name: 'Formal Trousers', qty: 4, unitPrice: 25 }, { name: 'Blazer (Dry Clean)', qty: 1, unitPrice: 120 }], 'Steam press'),
      buildOrder('LD-1005', 'cust-2', 'pg-1', 19, 2, 'Delivered', [{ name: 'T-Shirt', qty: 6, unitPrice: 10 }, { name: 'Jeans', qty: 3, unitPrice: 20 }, { name: 'Towel', qty: 2, unitPrice: 12 }], ''),
      buildOrder('LD-1006', 'cust-8', 'pg-2', 18, 2, 'Delivered', [{ name: 'Shirt', qty: 5, unitPrice: 12 }, { name: 'Pants', qty: 3, unitPrice: 18 }, { name: 'Blanket', qty: 1, unitPrice: 90 }], 'Heavy winter blanket'),
      buildOrder('LD-1007', 'cust-12', 'pg-3', 16, 2, 'Delivered', [{ name: 'Top / Kurti', qty: 5, unitPrice: 15 }, { name: 'Dupatta / Scarf', qty: 4, unitPrice: 10 }, { name: 'Bedsheet', qty: 1, unitPrice: 35 }], ''),
      buildOrder('LD-1008', 'cust-3', 'pg-1', 14, 2, 'Delivered', [{ name: 'Shirt', qty: 7, unitPrice: 10 }, { name: 'Pants', qty: 4, unitPrice: 15 }, { name: 'Hoodie / Jacket', qty: 1, unitPrice: 35 }], ''),
      buildOrder('LD-1009', 'cust-17', 'pg-4', 13, 1, 'Delivered', [{ name: 'Formal Shirt', qty: 5, unitPrice: 18 }, { name: 'Formal Trousers', qty: 3, unitPrice: 25 }, { name: 'Bedsheet', qty: 1, unitPrice: 45 }], 'Express'),
      buildOrder('LD-1010', 'cust-7', 'pg-2', 11, 2, 'Delivered', [{ name: 'T-Shirt', qty: 7, unitPrice: 12 }, { name: 'Jeans', qty: 3, unitPrice: 22 }, { name: 'Towel', qty: 2, unitPrice: 15 }], ''),
      buildOrder('LD-1011', 'cust-14', 'pg-3', 10, 2, 'Delivered', [{ name: 'Top / Kurti', qty: 8, unitPrice: 15 }, { name: 'Jeans / Leggings', qty: 4, unitPrice: 20 }, { name: 'Sweater / Cardigan', qty: 2, unitPrice: 40 }], ''),
      buildOrder('LD-1012', 'cust-4', 'pg-1', 9, 2, 'Delivered', [{ name: 'Shirt', qty: 4, unitPrice: 10 }, { name: 'T-Shirt', qty: 4, unitPrice: 10 }, { name: 'Blanket', qty: 1, unitPrice: 80 }], ''),
      buildOrder('LD-1013', 'cust-9', 'pg-2', 8, 2, 'Delivered', [{ name: 'Shirt', qty: 6, unitPrice: 12 }, { name: 'Pants', qty: 3, unitPrice: 18 }, { name: 'Bedsheet', qty: 2, unitPrice: 35 }], ''),
      buildOrder('LD-1014', 'cust-13', 'pg-3', 7, 2, 'Delivered', [{ name: 'Top / Kurti', qty: 5, unitPrice: 15 }, { name: 'T-Shirt', qty: 4, unitPrice: 12 }, { name: 'Towel', qty: 2, unitPrice: 15 }], ''),
      buildOrder('LD-1015', 'cust-18', 'pg-4', 6, 2, 'Delivered', [{ name: 'Formal Shirt', qty: 4, unitPrice: 18 }, { name: 'Jeans', qty: 2, unitPrice: 28 }, { name: 'Blazer (Dry Clean)', qty: 1, unitPrice: 120 }], ''),
      buildOrder('LD-1016', 'cust-1', 'pg-1', 5, 2, 'Delivered', [{ name: 'Shirt', qty: 6, unitPrice: 10 }, { name: 'T-Shirt', qty: 3, unitPrice: 10 }, { name: 'Pants', qty: 2, unitPrice: 15 }], ''),
      buildOrder('LD-1017', 'cust-5', 'pg-1', 4, 2, 'Delivered', [{ name: 'T-Shirt', qty: 5, unitPrice: 10 }, { name: 'Jeans', qty: 3, unitPrice: 20 }, { name: 'Bedsheet', qty: 2, unitPrice: 30 }], ''),
      buildOrder('LD-1018', 'cust-6', 'pg-2', 4, 2, 'Delivered', [{ name: 'Shirt', qty: 5, unitPrice: 12 }, { name: 'Hoodie / Jacket', qty: 2, unitPrice: 40 }, { name: 'Pants', qty: 2, unitPrice: 18 }], ''),
      buildOrder('LD-1019', 'cust-11', 'pg-3', 3, 2, 'Ready', [{ name: 'Top / Kurti', qty: 6, unitPrice: 15 }, { name: 'Dupatta / Scarf', qty: 3, unitPrice: 10 }, { name: 'Bedsheet', qty: 1, unitPrice: 35 }], 'Packed & tagged'),
      buildOrder('LD-1020', 'cust-16', 'pg-4', 3, 2, 'Ready', [{ name: 'Formal Shirt', qty: 7, unitPrice: 18 }, { name: 'Formal Trousers', qty: 4, unitPrice: 25 }], 'Ready for evening drop'),
      buildOrder('LD-1021', 'cust-8', 'pg-2', 2, 2, 'Ready', [{ name: 'Shirt', qty: 5, unitPrice: 12 }, { name: 'T-Shirt', qty: 4, unitPrice: 12 }, { name: 'Jeans', qty: 2, unitPrice: 22 }], ''),
      buildOrder('LD-1022', 'cust-2', 'pg-1', 2, 2, 'Washing', [{ name: 'Shirt', qty: 5, unitPrice: 10 }, { name: 'T-Shirt', qty: 4, unitPrice: 10 }, { name: 'Bedsheet', qty: 1, unitPrice: 30 }], ''),
      buildOrder('LD-1023', 'cust-15', 'pg-3', 1, 2, 'Washing', [{ name: 'Top / Kurti', qty: 4, unitPrice: 15 }, { name: 'Jeans / Leggings', qty: 3, unitPrice: 20 }, { name: 'Blanket', qty: 1, unitPrice: 85 }], ''),
      buildOrder('LD-1024', 'cust-10', 'pg-2', 1, 2, 'Washing', [{ name: 'T-Shirt', qty: 6, unitPrice: 12 }, { name: 'Pants', qty: 3, unitPrice: 18 }, { name: 'Towel', qty: 2, unitPrice: 15 }], ''),
      buildOrder('LD-1025', 'cust-17', 'pg-4', 1, 2, 'Received', [{ name: 'Formal Shirt', qty: 6, unitPrice: 18 }, { name: 'Formal Trousers', qty: 3, unitPrice: 25 }, { name: 'Bedsheet', qty: 1, unitPrice: 45 }], 'Collected at reception'),
      buildOrder('LD-1026', 'cust-3', 'pg-1', 0, 2, 'Received', [{ name: 'Shirt', qty: 5, unitPrice: 10 }, { name: 'T-Shirt', qty: 3, unitPrice: 10 }, { name: 'Pants', qty: 2, unitPrice: 15 }], 'Morning pickup'),
      buildOrder('LD-1027', 'cust-12', 'pg-3', 0, 2, 'Received', [{ name: 'Top / Kurti', qty: 5, unitPrice: 15 }, { name: 'Sweater / Cardigan', qty: 2, unitPrice: 40 }], 'Gentle cycle'),
      buildOrder('LD-1028', 'cust-18', 'pg-4', 0, 2, 'Received', [{ name: 'Formal Shirt', qty: 4, unitPrice: 18 }, { name: 'Formal Trousers', qty: 2, unitPrice: 25 }, { name: 'Towel', qty: 2, unitPrice: 18 }], '')
    ];

    const payments = [
      { id: 'pay-1', customerId: 'cust-1', pgId: 'pg-1', amount: 125, method: 'UPI', date: daysAgo(24), reference: 'UPI-409122', notes: 'Settled LD-1001' },
      { id: 'pay-2', customerId: 'cust-6', pgId: 'pg-2', amount: 152, method: 'Cash', date: daysAgo(23), reference: 'CASH-102', notes: '' },
      { id: 'pay-3', customerId: 'cust-11', pgId: 'pg-3', amount: 220, method: 'UPI', date: daysAgo(21), reference: 'UPI-411908', notes: 'Full settlement' },
      { id: 'pay-4', customerId: 'cust-16', pgId: 'pg-4', amount: 328, method: 'Bank Transfer', date: daysAgo(19), reference: 'IMPS-88210', notes: 'Monthly invoice 1' },
      { id: 'pay-5', customerId: 'cust-2', pgId: 'pg-1', amount: 144, method: 'UPI', date: daysAgo(17), reference: 'UPI-415221', notes: '' },
      { id: 'pay-6', customerId: 'cust-8', pgId: 'pg-2', amount: 120, method: 'Cash', date: daysAgo(15), reference: 'CASH-109', notes: 'Partial payment' },
      { id: 'pay-7', customerId: 'cust-12', pgId: 'pg-3', amount: 150, method: 'UPI', date: daysAgo(14), reference: 'UPI-419002', notes: '' },
      { id: 'pay-8', customerId: 'cust-3', pgId: 'pg-1', amount: 165, method: 'UPI', date: daysAgo(12), reference: 'UPI-421009', notes: '' },
      { id: 'pay-9', customerId: 'cust-17', pgId: 'pg-4', amount: 210, method: 'UPI', date: daysAgo(11), reference: 'UPI-423118', notes: '' },
      { id: 'pay-10', customerId: 'cust-7', pgId: 'pg-2', amount: 180, method: 'Cash', date: daysAgo(9), reference: 'CASH-114', notes: '' },
      { id: 'pay-11', customerId: 'cust-14', pgId: 'pg-3', amount: 200, method: 'Bank Transfer', date: daysAgo(8), reference: 'NEFT-77120', notes: 'Part payment' },
      { id: 'pay-12', customerId: 'cust-4', pgId: 'pg-1', amount: 100, method: 'Cash', date: daysAgo(7), reference: 'CASH-118', notes: 'Partial payment' },
      { id: 'pay-13', customerId: 'cust-9', pgId: 'pg-2', amount: 196, method: 'UPI', date: daysAgo(6), reference: 'UPI-429901', notes: '' },
      { id: 'pay-14', customerId: 'cust-13', pgId: 'pg-3', amount: 153, method: 'UPI', date: daysAgo(5), reference: 'UPI-431204', notes: '' },
      { id: 'pay-15', customerId: 'cust-18', pgId: 'pg-4', amount: 248, method: 'Bank Transfer', date: daysAgo(4), reference: 'IMPS-90341', notes: '' },
      { id: 'pay-16', customerId: 'cust-1', pgId: 'pg-1', amount: 120, method: 'UPI', date: daysAgo(3), reference: 'UPI-434512', notes: '' },
      { id: 'pay-17', customerId: 'cust-5', pgId: 'pg-1', amount: 100, method: 'Cash', date: daysAgo(2), reference: 'CASH-125', notes: 'Advance / partial' },
      { id: 'pay-18', customerId: 'cust-6', pgId: 'pg-2', amount: 176, method: 'UPI', date: daysAgo(2), reference: 'UPI-436110', notes: '' },
      { id: 'pay-19', customerId: 'cust-16', pgId: 'pg-4', amount: 150, method: 'UPI', date: daysAgo(1), reference: 'UPI-438290', notes: 'Partial against LD-1020' },
      { id: 'pay-20', customerId: 'cust-11', pgId: 'pg-3', amount: 100, method: 'UPI', date: daysAgo(0), reference: 'UPI-440105', notes: 'Part payment' }
    ];

    const expenses = [
      { id: 'exp-1', title: 'Industrial Liquid Detergent (20L)', category: 'Detergent', amount: 1450, date: daysAgo(24), pgId: '', notes: 'Bulk wholesale purchase' },
      { id: 'exp-2', title: 'Commercial Washer Electricity Bill', category: 'Electricity', amount: 2800, date: daysAgo(20), pgId: '', notes: 'Monthly meter billing' },
      { id: 'exp-3', title: 'Fabric Softener & Stain Remover', category: 'Detergent', amount: 780, date: daysAgo(17), pgId: 'pg-3', notes: 'Delicate fabric care stock' },
      { id: 'exp-4', title: 'Pickup Van Fuel Refill', category: 'Transportation', amount: 1150, date: daysAgo(15), pgId: 'pg-1', notes: 'Rohini & North Campus route' },
      { id: 'exp-5', title: 'Water Tanker Supply', category: 'Water', amount: 900, date: daysAgo(13), pgId: '', notes: '2000L backup supply' },
      { id: 'exp-6', title: 'Steam Iron Thermostat Repair', category: 'Maintenance', amount: 650, date: daysAgo(10), pgId: 'pg-4', notes: 'Replaced heating coil' },
      { id: 'exp-7', title: 'Heavy-Duty Laundry Mesh Bags (20 pcs)', category: 'Equipment', amount: 1200, date: daysAgo(8), pgId: 'pg-2', notes: 'Color-coded by PG' },
      { id: 'exp-8', title: 'Delivery Scooter Fuel', category: 'Transportation', amount: 620, date: daysAgo(5), pgId: '', notes: 'Weekly city runs' },
      { id: 'exp-9', title: 'Packaging Polybags & Room Tags', category: 'Other', amount: 540, date: daysAgo(3), pgId: '', notes: '1000 numbered waterproof tags' },
      { id: 'exp-10', title: 'Bleach & Whitener Refill', category: 'Detergent', amount: 460, date: daysAgo(1), pgId: 'pg-1', notes: '' }
    ];

    const settings = {
      businessName: 'LaundryDesk Pro Services',
      operatorName: 'Rakesh Arora',
      phone: '+91 98110 55432',
      email: 'ops@laundrydesk.in',
      address: 'Shop 14, Ground Floor, Sector 15 Market, Rohini, New Delhi',
      currency: '₹',
      currencyCode: 'INR',
      dateFormat: 'DD MMM YYYY',
      theme: 'light',
      compactMode: false,
      animations: true
    };

    return { pgs, pricing, customers, orders, payments, expenses, settings };
  }
  function loadData() {
  const emptyData = {
    pgs: [],
    pricing: {},
    customers: [],
    orders: [],
    payments: [],
    expenses: [],
    settings: {
    businessName: '',
    operatorName: '',
    phone: '',
    email: '',
    address: '',
    currency: '₹',
    currencyCode: 'INR',
    dateFormat: 'DD MMM YYYY',
    theme: 'light',
    compactMode: false,
    animations: true
    }
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(emptyData));
      return emptyData;
    }

    const parsed = JSON.parse(raw);

    if (!parsed || !Array.isArray(parsed.pgs)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(emptyData));
      return emptyData;
    }

    return parsed;
  } catch (err) {
    console.error('Storage load failed:', err);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(emptyData));
    return emptyData;
  }
}

  function saveData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return data;
  }

  function genId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  // Domain Financial Calculators (Single Source of Truth)
  function getCustomerFinancials(customerId, dataOpt) {
    const data = dataOpt || loadData();
    const custOrders = data.orders.filter(o => o.customerId === customerId);
    const custPayments = data.payments.filter(p => p.customerId === customerId);

    const totalClothes = custOrders.reduce((s, o) => s + Number(o.totalItems || 0), 0);
    const totalBilled = custOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const totalPaid = custPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const outstanding = Math.max(0, totalBilled - totalPaid);

    let paymentStatus = 'No Orders';
    if (totalBilled > 0) {
      if (outstanding === 0) paymentStatus = 'Paid';
      else if (totalPaid > 0) paymentStatus = 'Partial';
      else paymentStatus = 'Unpaid';
    }

    return {
      orderCount: custOrders.length,
      totalClothes,
      totalBilled,
      totalPaid,
      outstanding,
      paymentStatus
    };
  }

  /**
   * Allocates a customer's total payments chronologically (FIFO) across orders
   * so each order reflects an accurate Paid / Partial / Unpaid status.
   */
  function getOrderPaymentMap(dataOpt) {
    const data = dataOpt || loadData();
    const map = {};
    const paidByCustomer = {};

    data.payments.forEach(p => {
      paidByCustomer[p.customerId] = (paidByCustomer[p.customerId] || 0) + Number(p.amount || 0);
    });

    const ordersByCust = {};
    data.orders.forEach(o => {
      if (!ordersByCust[o.customerId]) ordersByCust[o.customerId] = [];
      ordersByCust[o.customerId].push(o);
    });

    Object.keys(ordersByCust).forEach(cid => {
      let pool = paidByCustomer[cid] || 0;
      const sorted = ordersByCust[cid]
        .slice()
        .sort((a, b) => a.dateReceived.localeCompare(b.dateReceived) || a.id.localeCompare(b.id));

      sorted.forEach(o => {
        const amt = Number(o.totalAmount || 0);
        if (pool >= amt && amt > 0) {
          map[o.id] = { paidAmount: amt, status: 'Paid' };
          pool -= amt;
        } else if (pool > 0) {
          map[o.id] = { paidAmount: pool, status: 'Partial' };
          pool = 0;
        } else {
          map[o.id] = { paidAmount: 0, status: 'Unpaid' };
        }
      });
    });

    return map;
  }

  function getPGStats(pgId, dataOpt) {
    const data = dataOpt || loadData();
    const customers = data.customers.filter(c => c.pgId === pgId);
    const orders = data.orders.filter(o => o.pgId === pgId);
    const payments = data.payments.filter(p => p.pgId === pgId);
    const expenses = data.expenses.filter(e => e.pgId === pgId);

    const totalBilled = orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const totalCollected = payments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const outstanding = Math.max(0, totalBilled - totalCollected);
    const activeOrders = orders.filter(o => o.status !== 'Delivered').length;
    const totalClothes = orders.reduce((s, o) => s + Number(o.totalItems || 0), 0);
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const collectionRate = totalBilled > 0 ? Math.min(100, Math.round((totalCollected / totalBilled) * 100)) : 100;

    return {
      customerCount: customers.length,
      totalOrders: orders.length,
      activeOrders,
      totalClothes,
      totalBilled,
      totalCollected,
      outstanding,
      totalExpenses,
      collectionRate
    };
  }

  // Repository API
  LD.Storage = {
    getAll() {
      return loadData();
    },

    // PGs
    getPGs() {
      return loadData().pgs;
    },
    getPGById(id) {
      return loadData().pgs.find(p => p.id === id) || null;
    },
    savePG(pg) {
      const data = loadData();
      const accents = [
        'linear-gradient(135deg, #4338CA 0%, #7C3AED 100%)',
        'linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)',
        'linear-gradient(135deg, #E11D48 0%, #FB7185 100%)',
        'linear-gradient(135deg, #EA580C 0%, #F59E0B 100%)',
        'linear-gradient(135deg, #0284C7 0%, #6366F1 100%)'
      ];
      if (pg.id) {
        const idx = data.pgs.findIndex(p => p.id === pg.id);
        if (idx !== -1) data.pgs[idx] = { ...data.pgs[idx], ...pg };
      } else {
        const newId = genId('pg');
        data.pgs.push({
          id: newId,
          name: pg.name,
          address: pg.address,
          contactPerson: pg.contactPerson,
          contactNumber: pg.contactNumber,
          notes: pg.notes || '',
          status: pg.status || 'active',
          accent: accents[data.pgs.length % accents.length],
          createdAt: daysAgo(0)
        });
        data.pricing[newId] = [
          { id: genId('pr'), name: 'Shirt', price: 12, active: true },
          { id: genId('pr'), name: 'T-Shirt', price: 12, active: true },
          { id: genId('pr'), name: 'Pants', price: 18, active: true },
          { id: genId('pr'), name: 'Jeans', price: 22, active: true },
          { id: genId('pr'), name: 'Bedsheet', price: 35, active: true },
          { id: genId('pr'), name: 'Towel', price: 15, active: true }
        ];
      }
      saveData(data);
      return data.pgs;
    },
    togglePGStatus(id) {
      const data = loadData();
      const pg = data.pgs.find(p => p.id === id);
      if (pg) {
        pg.status = pg.status === 'active' ? 'inactive' : 'active';
        saveData(data);
      }
      return pg;
    },
    deletePG(id) {
      const data = loadData();
      data.pgs = data.pgs.filter(p => p.id !== id);
      delete data.pricing[id];
      saveData(data);
    },

    // PG-Specific Pricing
    getPricing(pgId) {
      const data = loadData();
      return data.pricing[pgId] || [];
    },
    savePricing(pgId, items) {
      const data = loadData();
      data.pricing[pgId] = items.map(it => ({
        id: it.id || genId('pr'),
        name: it.name.trim(),
        price: Math.max(1, Number(it.price) || 0),
        active: Boolean(it.active)
      }));
      saveData(data);
      return data.pricing[pgId];
    },

    // Customers
    getCustomers() {
      return loadData().customers;
    },
    getCustomerById(id) {
      return loadData().customers.find(c => c.id === id) || null;
    },
    saveCustomer(customer) {
      const data = loadData();
      if (customer.id) {
        const idx = data.customers.findIndex(c => c.id === customer.id);
        if (idx !== -1) data.customers[idx] = { ...data.customers[idx], ...customer };
      } else {
        data.customers.push({
          id: genId('cust'),
          name: customer.name.trim(),
          room: customer.room.trim(),
          phone: customer.phone.trim(),
          pgId: customer.pgId,
          joiningDate: customer.joiningDate || daysAgo(0),
          notes: customer.notes || ''
        });
      }
      saveData(data);
      return data.customers;
    },
    deleteCustomer(id) {
      const data = loadData();
      data.customers = data.customers.filter(c => c.id !== id);
      data.orders = data.orders.filter(o => o.customerId !== id);
      data.payments = data.payments.filter(p => p.customerId !== id);
      saveData(data);
    },

    // Orders (Preserves Historical Item Prices)
    getOrders() {
      return loadData().orders;
    },
    createOrder(orderInput) {
      const data = loadData();
      const maxNum = data.orders.reduce((max, o) => {
        const num = parseInt((o.id || '').replace('LD-', ''), 10);
        return isNaN(num) ? max : Math.max(max, num);
      }, 1000);
      const items = orderInput.items.map(it => ({
        name: it.name,
        qty: Number(it.qty),
        unitPrice: Number(it.unitPrice),
        total: Number(it.qty) * Number(it.unitPrice)
      }));
      const newOrder = {
        id: `LD-${maxNum + 1}`,
        customerId: orderInput.customerId,
        pgId: orderInput.pgId,
        dateReceived: orderInput.dateReceived || daysAgo(0),
        expectedDelivery: orderInput.expectedDelivery || daysFromNow(2),
        items,
        totalItems: items.reduce((s, it) => s + it.qty, 0),
        totalAmount: items.reduce((s, it) => s + it.total, 0),
        status: orderInput.status || 'Received',
        notes: orderInput.notes || ''
      };
      data.orders.unshift(newOrder);
      saveData(data);
      return newOrder;
    },
    updateOrderStatus(orderId, status) {
      const data = loadData();
      const order = data.orders.find(o => o.id === orderId);
      if (order) {
        order.status = status;
        saveData(data);
      }
      return order;
    },
    deleteOrder(orderId) {
      const data = loadData();
      data.orders = data.orders.filter(o => o.id !== orderId);
      saveData(data);
    },

    // Payments (Blocks Overpayment)
    getPayments() {
      return loadData().payments;
    },
    addPayment(paymentInput) {
      const data = loadData();
      const fin = getCustomerFinancials(paymentInput.customerId, data);
      const amt = Number(paymentInput.amount);
      if (amt <= 0) throw new Error('Payment amount must be greater than zero.');
      if (amt > fin.outstanding) {
        throw new Error(`Amount exceeds remaining balance of ₹${fin.outstanding}.`);
      }
      const newPay = {
        id: genId('pay'),
        customerId: paymentInput.customerId,
        pgId: paymentInput.pgId,
        amount: amt,
        method: paymentInput.method || 'UPI',
        date: paymentInput.date || daysAgo(0),
        reference: (paymentInput.reference || '').trim(),
        notes: (paymentInput.notes || '').trim()
      };
      data.payments.unshift(newPay);
      saveData(data);
      return newPay;
    },
    deletePayment(id) {
      const data = loadData();
      data.payments = data.payments.filter(p => p.id !== id);
      saveData(data);
    },

    // Expenses
    getExpenses() {
      return loadData().expenses;
    },
    saveExpense(exp) {
      const data = loadData();
      if (exp.id) {
        const idx = data.expenses.findIndex(e => e.id === exp.id);
        if (idx !== -1) {
          data.expenses[idx] = {
            ...data.expenses[idx],
            title: exp.title.trim(),
            category: exp.category,
            amount: Number(exp.amount),
            date: exp.date,
            pgId: exp.pgId || '',
            notes: (exp.notes || '').trim()
          };
        }
      } else {
        data.expenses.unshift({
          id: genId('exp'),
          title: exp.title.trim(),
          category: exp.category,
          amount: Number(exp.amount),
          date: exp.date || daysAgo(0),
          pgId: exp.pgId || '',
          notes: (exp.notes || '').trim()
        });
      }
      saveData(data);
      return data.expenses;
    },
    deleteExpense(id) {
      const data = loadData();
      data.expenses = data.expenses.filter(e => e.id !== id);
      saveData(data);
    },

    // Settings
    getSettings() {
      return loadData().settings;
    },
    saveSettings(nextSettings) {
      const data = loadData();
      data.settings = { ...data.settings, ...nextSettings };
      saveData(data);
      return data.settings;
    },

    // Backup / Restore / Reset
    exportJSON() {
      return JSON.stringify(loadData(), null, 2);
    },
    importJSON(jsonStr) {
      const parsed = JSON.parse(jsonStr);
      if (!parsed.pgs || !parsed.customers || !parsed.orders) {
        throw new Error('Invalid LaundryDesk backup file.');
      }
      saveData(parsed);
      return parsed;
    },
    resetDemoData() {
    const data = loadData();

    data.pgs = [];
    data.pricing = {};
    data.customers = [];
    data.orders = [];
    data.payments = [];
    data.expenses = [];

    saveData(data);
    return data;
  },

    // Domain Calculators
    getCustomerFinancials,
    getOrderPaymentMap,
    getPGStats
  };
})(window.LaundryDesk);