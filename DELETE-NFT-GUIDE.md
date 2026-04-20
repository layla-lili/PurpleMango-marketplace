# 🗑️ NFT Deletion & Validation Guide

## What's New

### 1. **Better Image URL Validation**
The minting form now has **strict image URL validation**:
- ✅ Must start with `https://` or `http://`
- ✅ Must be a valid URL format
- ❌ Invalid URLs are rejected with clear error messages

**Before:** "https://example.com/image.pn" (missing 'g') → Got submitted  
**After:** Shows error: "Image URL must start with http:// or https://"

---

### 2. **Delete NFTs from Your Portfolio**

#### Where to Delete:
1. Go to `/portfolio` 
2. Find the NFT you want to delete
3. Click the **🗑️ Delete** button (red button in top-right)
4. Confirm in the popup

#### Deletion Rules:
- ❌ **Cannot delete listed NFTs** (button disabled if listing exists)
  - Must cancel the listing first, then delete
- ✅ **Can delete temporary or owned NFTs** at any time
- ⚠️ **Cannot be undone** - deletes from database

---

## API Endpoints

### Delete an NFT
```bash
DELETE /api/nfts/{mintAddress}
```

**Response (Success):**
```json
{
  "success": true,
  "message": "✅ NFT (HZmHSrwAUREDYyoUBKn9GYCMAYtujZLaPa7oUWdsCxoS) deleted successfully",
  "data": { /* NFT object */ }
}
```

**Response (Error - Active Listing):**
```json
{
  "success": false,
  "error": "Cannot delete NFT with active listings. Remove listings first."
}
```

**Response (Error - Not Found):**
```json
{
  "success": false,
  "error": "NFT with mint ... not found"
}
```

---

## Example: Testing the Features

### Test Invalid Image URL (Validation)
```
1. Go to /mint
2. Fill in:
   - Name: "Test NFT"
   - Collection: "general"
   - Image URL: "https://example.com/image" (invalid)
3. Click "Mint NFT"
4. See error: "Image must be a valid URL"
```

### Test Delete Flow
```
1. Create an NFT (will be temporary or on-chain)
2. Go to /portfolio
3. Find the NFT
4. Click 🗑️ Delete
5. Confirm deletion
6. NFT removed from portfolio ✅
```

### Test Delete with Active Listing
```
1. List an NFT for sale
2. Go to /portfolio
3. 🗑️ Delete button is DISABLED (grayed out)
4. Hover to see tooltip: "Cancel listing first to delete"
5. Go to /explore → Cancel listing
6. Return to /portfolio → Delete button now ENABLED ✅
```

---

## Technical Details

### What Gets Deleted?
```
DELETE /api/nfts/:mintAddress
  ↓
Service checks for active listings
  ↓
If has listings → Error (cannot delete)
  ↓
If no listings → Delete from PostgreSQL
  ↓
Cascading deletes:
  - NFT record removed
  - Transfers history stays (audit trail)
  - Old purchases stay (history)
```

### Frontend Behavior
```
Click 🗑️ Delete
  ↓
Show confirmation dialog
  ↓
Check if listed (disable delete if yes)
  ↓
Send DELETE request
  ↓
Success → Remove from UI + Alert
  ↓
Error → Show error message + Keep in UI
```

---

## Image URL Validation Rules

**Valid URLs:**
```
✅ https://images.unsplash.com/photo-...
✅ https://ipfs.io/ipfs/QmX...
✅ https://arweave.net/...
✅ http://localhost:8080/image.png (for testing)
```

**Invalid URLs:**
```
❌ image.png (no protocol)
❌ example.com/image.png (missing protocol)
❌ ftp://example.com/image.png (wrong protocol)
❌ https://inva lid.com/image (spaces in URL)
❌ "" (empty string - okay, optional field)
```

---

## Files Modified

| Component | Change |
|-----------|--------|
| Backend Validator | Stricter URL validation with protocol check |
| Backend Controller | New `deleteNFT` endpoint |
| Backend Service | Delete logic with listing check |
| Backend Routes | Added `DELETE /api/nfts/:mintAddress` |
| Frontend Portfolio | Delete button + confirmation + error handling |

---

## Testing Checklist

- [ ] Test invalid image URL → See validation error
- [ ] Test delete on unlisted NFT → Successfully deleted
- [ ] Test delete on listed NFT → Button disabled
- [ ] Cancel listing → Delete button becomes enabled
- [ ] Delete → See confirmation + success message
- [ ] Portfolio refreshes after delete

---

## Quick Reference

| Feature | Location | How to Use |
|---------|----------|-----------|
| **Mint with Validation** | `/mint` | Select collection + try invalid image URL |
| **Delete NFT** | `/portfolio` | Click 🗑️ Delete button on any unlisted NFT |
| **Check Listings** | `/portfolio` | "Listed" badge shows if NFT is for sale |
| **API** | Backend | `DELETE /api/nfts/:mintAddress` |

