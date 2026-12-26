function call(method, options) {
  return new Promise((resolve, reject) => method(Object.assign({}, options, {success:resolve,fail:reject})));
}
const MAX_SAVED_BYTES = 5 * 1024 * 1024;
async function preparePhoto(file, fs) {
  if (file.size > 20 * 1024 * 1024) throw new Error('单张原始照片请控制在 20 MB 以内。');
  let compressed;
  if (typeof wx.compressImage === 'function') {
    try {
      compressed = await call(wx.compressImage.bind(wx), {src:file.tempFilePath,quality:70});
    } catch (error) {
      if (/cancel/i.test(error.errMsg || error.message)) throw error;
      // A small original is still usable if the device cannot compress this format.
    }
  }
  const path = compressed && compressed.tempFilePath;
  if (!path || path === file.tempFilePath) {
    if (file.size > 0 && file.size <= MAX_SAVED_BYTES) return file.tempFilePath;
    throw new Error('无法压缩这张照片，请选择 5 MB 以内的图片。');
  }
  const size = typeof fs.stat === 'function' ? (await call(fs.stat.bind(fs), {path})).stats.size : file.size;
  if (!(size > 0 && size <= MAX_SAVED_BYTES)) throw new Error('压缩后照片需在 5 MB 以内，请换一张较小的图片。');
  return path;
}

function photoError(error) {
  const message = error.errMsg || error.message || '';
  if (/cancel/i.test(message)) return '';
  if (/storage limit|maximum size|no space|quota|disk full|ENOSPC|空间不足/i.test(message)) return '本机存储空间不足，请清理空间后再添加照片。';
  if (/auth|privacy|permission denied/i.test(message)) return '照片未添加，请检查微信隐私和相册、相机授权。';
  return '照片未添加。' + (error.message || '请换一张照片或稍后重试。');
}

async function chooseSavedPhotos(count) {
  if (typeof wx.chooseMedia !== 'function') throw new Error('当前微信版本不支持选择照片，请升级微信后再试。');
  // Use WeChat authorization itself; never substitute a local consent flag.
  if (typeof wx.requirePrivacyAuthorize === 'function') await call(wx.requirePrivacyAuthorize.bind(wx), {});
  const result = await call(wx.chooseMedia.bind(wx), {count,mediaType:['image'],sourceType:['album','camera'],sizeType:['compressed']});
  const fs=wx.getFileSystemManager(), paths=[];
  try {
    for(const file of result.tempFiles) {
      const tempFilePath = await preparePhoto(file, fs);
      const saved=await call(fs.saveFile.bind(fs), {tempFilePath});
      paths.push(saved.savedFilePath);
    }
    return paths;
  } catch(error) {
    paths.forEach(filePath=>fs.unlink({filePath,fail(){}}));
    throw error;
  }
}
function removeUnreferenced(paths, snapshot) {
  const referenced=new Set(snapshot.items.concat(snapshot.photoArchive || []).flatMap(item=>item.photos||[]));
  paths.filter(path=>!referenced.has(path)).forEach(filePath=>wx.getFileSystemManager().unlink({filePath,fail(){}}));
}
module.exports={chooseSavedPhotos,removeUnreferenced,photoError};
