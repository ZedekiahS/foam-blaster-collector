const ui=require('../../utils/ui');
const { getModel }=require('../../data/unified-catalog');
const openImages=require('../../data/open-images');
const openImageCredits=Object.values(openImages).map(image=>({
  title:image.title,
  credit:image.credit,
  note:image.modified?image.modificationNote:'未修改原图',
  sourcePage:image.sourcePage,
  licenseUrl:image.licenseUrl
}));
Page({
  data:{openImageCount:Object.keys(openImages).length,openImageCredits,showImageCredits:false,showImport:false,backupText:'',error:'',archives:[]},
  onShow(){this.refreshPhotos();},
  refreshPhotos(){
    const groups=ui.state().photoArchive||[];
    this.setData({archives:groups.map((group,index)=>{
      const model=getModel(group.modelId);
      return {index,name:model?model.name:group.modelId,count:group.photos.length};
    })});
  },
  previewPhotos(e){
    const group=(ui.state().photoArchive||[])[Number(e.currentTarget.dataset.index)];
    if(group)wx.previewImage({urls:group.photos});
  },
  recoverPhotos(e){
    const index=Number(e.currentTarget.dataset.index);
    const group=this.data.archives[index];
    if(!group)return;
    wx.showModal({title:'取回本机照片？',content:`将用这 ${group.count} 张照片为 ${group.name} 新建一条收藏，数量为 1。已有收藏和封面不变。`,confirmText:'取回',success:result=>{
      if(!result.confirm)return;
      ui.run(this,()=>{
        getApp().store.recoverPhotos(index);
        this.refreshPhotos();
        wx.showToast({title:'已存入收藏',icon:'success'});
      });
    }});
  },
  toggleImageCredits(){this.setData({showImageCredits:!this.data.showImageCredits});},
  copyImageCredit(e){
    const image=this.data.openImageCredits[Number(e.currentTarget.dataset.index)];
    if(!image) return;
    wx.setClipboardData({data:`${image.title}\n${image.credit}\n${image.note}\n来源：${image.sourcePage}\n许可：${image.licenseUrl}`});
  },
  exportData() {
    ui.run(this,()=>{
      if(!getApp().store) throw new Error('记录未能读取，不能导出空白内容覆盖原备份。');
      const backup=getApp().store.exportBackup();
      wx.setClipboardData({data:JSON.stringify(backup,null,2),success(){wx.showModal({title:'文字记录已复制',content:'请粘贴到自己的文件保存，勿转发。备份可能包含旧版评分和体验历史，实物照片请另行保存。',showCancel:false});},fail(){wx.showToast({title:'复制失败，请重试',icon:'none'});}});
    });
  },
  toggleImport(){this.setData({showImport:!this.data.showImport,backupText:'',error:''});},
  backupInput(e){this.setData({backupText:e.detail.value,error:''});},
  importData(){
    if(this.importPending) return;
    ui.run(this,()=>{
      const store=getApp().store;
      if(!store) throw new Error('本机记录暂时无法读取，请重新打开小程序后再恢复。');
      const text=this.data.backupText;
      const summary=store.inspectBackup(text);
      this.importPending=true;
      wx.showModal({
        title:'替换本机文字记录？',
        content:`将恢复 ${summary.itemCount} 条收藏、${summary.wantedCount} 个想收、${summary.collectionSetCount} 个收藏集和 ${summary.reviewCount} 条本机评分。现有文字记录将被替换，请先备份。编号、型号和版本一致时保留本机照片和封面，其余照片可在本页取回。`,
        confirmText:'确认恢复',
        success:result=>{
          this.importPending=false;
          if(!result.confirm) return;
          ui.run(this,()=>{
            store.restoreBackup(text,true,{keepLocalPhotos:true});
            this.refreshPhotos();
            this.setData({backupText:'',showImport:false});
            wx.showToast({title:'文字记录已恢复',icon:'success'});
          });
        },
        fail:()=>{this.importPending=false;this.setData({error:'未能打开确认窗口，请重试。'});}
      });
    });
  }
});
