function call(method, options) {
  return new Promise((resolve, reject) => method(Object.assign({}, options, {success:resolve,fail:reject})));
}
async function chooseSavedPhotos(count) {
  if (typeof wx.chooseMedia !== 'function') throw new Error('当前微信版本不支持选择照片，请升级微信后再试。');
  // Use WeChat authorization itself; never substitute a local consent flag.
  if (typeof wx.requirePrivacyAuthorize === 'function') await call(wx.requirePrivacyAuthorize.bind(wx), {});
  const result = await call(wx.chooseMedia.bind(wx), {count,mediaType:['image'],sourceType:['album','camera'],sizeType:['compressed']});
  const fs=wx.getFileSystemManager(), paths=[];
  try {
    for(const file of result.tempFiles) {
      if(file.size > 20 * 1024 * 1024) throw new Error('单张原始照片请控制在 20 MB 以内。');
      let tempFilePath=file.tempFilePath;
      if(typeof wx.compressImage==='function') {
        try {
          const compressed=await call(wx.compressImage.bind(wx), {src:tempFilePath,quality:70});
          if(compressed&&compressed.tempFilePath)tempFilePath=compressed.tempFilePath;
        } catch (_) {}
      } else if(file.size > 5 * 1024 * 1024) throw new Error('当前微信版本无法压缩照片，单张照片请控制在 5 MB 以内。');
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
  const referenced=new Set(snapshot.items.flatMap(item=>item.photos||[]));
  paths.filter(path=>!referenced.has(path)).forEach(filePath=>wx.getFileSystemManager().unlink({filePath,fail(){}}));
}
module.exports={chooseSavedPhotos,removeUnreferenced};
