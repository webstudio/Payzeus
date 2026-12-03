// Static reference data. In production, banks come from 1LINK/Raast directory and
// billers from your bill-payment aggregator's catalogue.
const BANKS = [
  { code: 'HBL', name: 'Habib Bank Limited' }, { code: 'UBL', name: 'United Bank Limited' },
  { code: 'MCB', name: 'MCB Bank' }, { code: 'ABL', name: 'Allied Bank' },
  { code: 'MEZN', name: 'Meezan Bank' }, { code: 'BAHL', name: 'Bank AL Habib' },
  { code: 'ALFH', name: 'Bank Alfalah' }, { code: 'NBP', name: 'National Bank of Pakistan' },
  { code: 'FAYS', name: 'Faysal Bank' }, { code: 'ASCM', name: 'Askari Bank' },
  { code: 'SCBL', name: 'Standard Chartered' }, { code: 'BKIP', name: 'BankIslami' },
  { code: 'JSBL', name: 'JS Bank' }, { code: 'SONE', name: 'Soneri Bank' },
  { code: 'JCMA', name: 'JazzCash (Wallet)' }, { code: 'TMFB', name: 'Easypaisa (Wallet)' },
  { code: 'NAYA', name: 'NayaPay (Wallet)' },
];

const BILLERS = [
  { id: 'iesco', name: 'IESCO', category: 'Electricity' }, { id: 'lesco', name: 'LESCO', category: 'Electricity' },
  { id: 'kelectric', name: 'K-Electric', category: 'Electricity' }, { id: 'fesco', name: 'FESCO', category: 'Electricity' },
  { id: 'mepco', name: 'MEPCO', category: 'Electricity' }, { id: 'gepco', name: 'GEPCO', category: 'Electricity' },
  { id: 'pesco', name: 'PESCO', category: 'Electricity' },
  { id: 'sngpl', name: 'SNGPL', category: 'Gas' }, { id: 'ssgc', name: 'SSGC', category: 'Gas' },
  { id: 'ptcl', name: 'PTCL', category: 'Internet & Landline' }, { id: 'nayatel', name: 'Nayatel', category: 'Internet & Landline' },
  { id: 'stormfiber', name: 'StormFiber', category: 'Internet & Landline' }, { id: 'transworld', name: 'Transworld', category: 'Internet & Landline' },
  { id: 'wasa-rwp', name: 'WASA Rawalpindi', category: 'Water' }, { id: 'kwsc', name: 'Karachi Water', category: 'Water' },
  { id: 'jazz-post', name: 'Jazz Postpaid', category: 'Mobile Postpaid' }, { id: 'zong-post', name: 'Zong Postpaid', category: 'Mobile Postpaid' },
  { id: 'fbr', name: 'FBR (PSID)', category: 'Government' }, { id: 'excise-pb', name: 'Punjab Excise', category: 'Government' },
];

const OPERATORS = [
  { id: 'jazz', name: 'Jazz', prefixes: ['300', '301', '302', '303', '304', '305', '306', '307', '308', '309', '320', '321', '322', '323', '324', '325'] },
  { id: 'zong', name: 'Zong', prefixes: ['310', '311', '312', '313', '314', '315', '316', '317', '318', '319', '370'] },
  { id: 'ufone', name: 'Ufone', prefixes: ['330', '331', '332', '333', '334', '335', '336', '337'] },
  { id: 'telenor', name: 'Telenor', prefixes: ['340', '341', '342', '343', '344', '345', '346', '347', '348', '349'] },
  { id: 'onic', name: 'Onic', prefixes: ['339'] },
];

const USD_SOURCES = ['Upwork', 'Fiverr', 'Payoneer', 'Skrill', 'Wise', 'Direct client (SWIFT)'];

module.exports = { BANKS, BILLERS, OPERATORS, USD_SOURCES };
