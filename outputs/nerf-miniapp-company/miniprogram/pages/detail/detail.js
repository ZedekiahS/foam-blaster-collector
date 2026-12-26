const { getModel } = require('../../data/unified-catalog');
const { getBrand } = require('../../data/brands');
const { getProductDetails } = require('../../data/product-details');
const imageGalleries = require('../../data/image-galleries');
const openImages = require('../../data/open-images');
const { compactImageSource, isFandomImage, isBlockedImage } = require('../../utils/image-source');
const ui = require('../../utils/ui');
const photos = require('../../utils/photos');
const share = require('../../utils/share');

const VERSION_TYPE_LABELS={original:'首发版本',colorway:'配色版本','current-colorway':'当前配色','series-version':'系列换装','current-series-version':'后续系列版','licensed-series-version':'联名换装','retailer-version':'渠道版本','retailer-current-version':'渠道在售版','regional-performance-version':'地区性能版','performance-and-packaging-version':'性能／包装版',bundle:'套装版本',standard:'标准版本'};

function userFacingSummary(value) {
  const text=String(value||'').trim();
  return /归并|待核|复核|资料.*补|来源/.test(text)?'':text;
}

function variantView(variant) {
  if(!variant)return null;
  const rawRegion=variant.regionLabel||ui.label('region',variant.region);
  return Object.assign({},variant,{
    regionLabel:/^global$/i.test(rawRegion)?'多个市场':rawRegion,
    versionKindLabel:VERSION_TYPE_LABELS[variant.type]||'版本资料',
    triggerLabel:variant.trigger?ui.label('trigger',variant.trigger):''
  });
}

function withLocalCover(gallery,src) {
  return src?[{src,displaySrc:src,thumbSrc:src,localCover:true},...gallery]:gallery;
}

// A request can outlive its detail page. Only a newer successful write supersedes it.
function beginReviewWrite(modelId) {
  const app=getApp();
  if(!app.reviewWrites)app.reviewWrites=new Map();
  const state=app.reviewWrites.get(modelId)||{issued:0,applied:0};
  app.reviewWrites.set(modelId,state);
  const number=++state.issued;
  return ()=>{
    if(number<state.applied)throw new Error('评价已在其他页面更新，请重新加载。');
    state.applied=number;
  };
}

Page({
  data:{model:null,selectedVariant:null,quantity:'1',note:'',photos:[],coverPhoto:'',itemId:null,score:8,reviewText:'',review:null,error:'',storageError:'',wanted:false,photoBusy:false,canWrite:false,activeTab:'info',specsExpanded:false,formFocused:false,units:[],detailFacts:[],variantNotes:[],hasDetails:false,missingDetailCopy:'',overview:'',gallery:[],galleryFailed:false,imageLoading:false,coverPreviewReady:false,activeImage:null,activeImageIndex:0,publicAverage:null,publicCount:0,publicComments:[],publicState:'loading',publicMine:null,publishing:false,removing:false},
  onLoad(options){
    this.unloaded=false;
    this.pendingPhotos=[];
    const model=getModel(options.id);
    if(!model){this.setData({error:'这条型号资料不存在，请返回图鉴。'});return;}
    this.model=model;
    const snapshot=ui.state();
    const variants=model.variants||[];
    const requestedVariant=variants.find(variant=>variant.id===options.variant);
    const items=snapshot.items.filter(item=>item.modelId===model.id);
    const item=items.find(item=>item.id===options.item) ||
      (requestedVariant ? items.find(item=>item.variantId===requestedVariant.id) : items[0]);
    const selectedVariant=variantView(variants.find(variant=>item&&variant.id===item.variantId)||requestedVariant||variants[0]);
    const modelUnits=model.units||[];
    const units=modelUnits.map(unit=>({id:unit.id,name:unit.name,modes:(unit.modes||[]).map(mode=>({id:mode.id,name:mode.name,rows:['power','priming','feed','loading','firing','projectiles','ammo'].filter(key=>mode[key]!=null&&mode[key]!=='').map(key=>({key,title:({power:'动力',priming:'上膛动作',feed:'供弹结构',loading:'装填方式',firing:'发射方式',projectiles:'每次射出',ammo:'适用弹种'})[key],value:ui.label(key,mode[key])})),features:(mode.features||[]).map(f=>ui.label('features',f))}))}));
    const modes=modelUnits.reduce((all,unit)=>all.concat(unit.modes||[]),[]);
    const fallbackFacts=['power','priming','ammo'].map(key=>{
      const values=modes.map(mode=>mode[key]).filter(value=>value!=null&&value!=='');
      if(key==='ammo'&&!values.length&&model.ammo)values.push(model.ammo);
      return {key,title:({power:'动力',priming:'上膛',ammo:'适用弹种'})[key],value:Array.from(new Set(values.map(value=>ui.label(key,value)))).join(' / ')};
    }).filter(fact=>fact.value);
    if(model.releaseYear)fallbackFacts.unshift({key:'releaseYear',title:'首次发行',value:model.releaseYear+' 年'});
    const detail=getProductDetails(model);
    const detailFacts=(detail.facts||fallbackFacts).map((fact,index)=>Object.assign({key:'fact-'+index},fact));
    const variantNotes=(detail.editions||variants.map(variant=>({name:variant.name||model.englishName||model.name,type:VERSION_TYPE_LABELS[variant.type]||'版本资料',year:variant.year||'',region:variant.regionLabel||ui.label('region',variant.region),productCode:variant.productCode||'',note:variant.regionNote||''}))).map((entry,index)=>Object.assign({key:'edition-'+index},entry));
    const openImage=openImages[model.id]||null;
    this.originalGallery=(imageGalleries[model.id]||[]).map(src=>{
      const image=openImage&&openImage.src===src?openImage:{src,publicationRights:'reference-only',remote:!src.startsWith('/')};
      return Object.assign({},image,{displaySrc:compactImageSource(src,640),thumbSrc:compactImageSource(src,320),reusable:image.publicationRights==='licensed'||image.publicationRights==='public-domain'});
    });
    const owner=items.find(entry=>entry.coverPhoto);
    const gallery=withLocalCover(this.originalGallery,owner&&owner.coverPhoto);
    const cover=gallery[0]||null;
    const brand=getBrand(model.brandId);
    const requestedTab=options.tab==='info'?'info':options.tab==='review'?'experience':options.tab==='collection'?'collection':'';
    this.setData({model,brand,brandClass:brand.className,cover,gallery,imageLoading:!!cover,coverPreviewReady:false,galleryFailed:false,activeImage:cover,activeImageIndex:0,units,detailFacts,variantNotes,hasDetails:detailFacts.length>0||units.length>0||variantNotes.length>0,missingDetailCopy:detail.missingDetailCopy||'',overview:detail.overview||userFacingSummary(model.summary),selectedVariant,itemId:item?item.id:null,quantity:item?String(item.quantity):'1',note:item?item.note:'',photos:item?item.photos:[],coverPhoto:item&&item.coverPhoto||'',storageError:getApp().storageError,canWrite:!!getApp().store,activeTab:requestedTab||(item?'collection':'info')});
    wx.setNavigationBarTitle({title:model.name});
    share.enable();
    this.savedItem=this.itemDraft();
    this.savedScore=this.data.score;
    this.savedReviewText='';
    this.refreshLocalReview();
    this.loadPublicReviews();
  },
  onShareAppMessage(){return share.detail(this.model);},
  onShareTimeline(){return share.detailTimeline(this.model);},
  onUnload(){this.unloaded=true;if(this.pendingPhotos&&this.pendingPhotos.length)photos.removeUnreferenced(this.pendingPhotos,ui.state());},
  refreshLocalReview(){
    const variant=this.data.selectedVariant;
    const snapshot=ui.state();
    const review=variant?snapshot.reviews.find(r=>r.variantId===variant.id):null;
    const displayReview=review?Object.assign({},review,{history:review.history.map((h,index)=>Object.assign({},h,{key:review.id+'-'+index,date:ui.dateText(h.at)}))}):null;
    this.setData({wanted:!!(variant&&snapshot.wanted.includes(variant.id)),review:displayReview});
    this.draftChanged();
  },
  applyPublic(result,fillEditor=false){
    if(this.unloaded)return;
    // A successful save or deletion supersedes any pending list response.
    this.publicListRequest=null;
    const update={publicMine:result.mine||null,publicAverage:result.average,publicCount:result.count,publicComments:(result.comments||[]).map(comment=>Object.assign({},comment,{date:comment.date?ui.dateText(comment.date):''})),publicState:result.available===false?'unavailable':'ready'};
    if(fillEditor&&update.publicState==='ready'){
      const score=result.mine?result.mine.score:8;
      const text=result.mine?result.mine.text:'';
      if(this.data.score===this.savedScore)update.score=score;
      if(this.data.reviewText===this.savedReviewText)update.reviewText=text;
      this.savedScore=score;
      this.savedReviewText=text;
    }
    this.setData(update);
    this.draftChanged();
  },
  loadPublicReviews(){
    const request={};
    this.publicListRequest=request;
    const service=getApp().publicReviews;
    if(!service){this.setData({publicState:'unavailable'});return Promise.resolve();}
    this.setData({publicState:'loading'});
    return service.list(this.model.id).then(result=>{
      if(request===this.publicListRequest)this.applyPublic(result,true);
    },()=>{
      if(!this.unloaded&&request===this.publicListRequest)this.setData({publicState:'error'});
    });
  },
  reportReview(e){
    const id=e.currentTarget.dataset.id;
    wx.showModal({title:'举报这条评价？',content:'举报后会进入人工审核。',success:result=>{
      if(!result.confirm)return;
      getApp().publicReviews.report({id,reason:'内容不当'}).then(()=>wx.showToast({title:'已提交举报',icon:'none'}))
        .catch(error=>this.setData({error:error.message||'举报提交失败。'}));
    }});
  },
  selectTab(e){const tab=e.currentTarget.dataset.tab;if(['info','collection','experience'].includes(tab))this.setData({activeTab:tab,formFocused:false,error:''});},
  toggleSection(){this.setData({specsExpanded:!this.data.specsExpanded});},
  collectionAction(){
    if(this.data.activeTab==='collection'){this.saveItem();return;}
    this.setData({activeTab:'collection',formFocused:false},()=>{if(typeof wx.pageScrollTo==='function')wx.pageScrollTo({selector:'#detail-tabs',duration:200});});
  },
  draftChanged(){ui.guardLeave(this,this.itemDraft()!==this.savedItem||this.data.reviewText.trim()!==this.savedReviewText||this.data.score!==this.savedScore);},
  itemDraft(){const {quantity,note,photos,coverPhoto}=this.data;return JSON.stringify([quantity,note,photos,coverPhoto]);},
  formFocus(){this.setData({formFocused:true});},
  formBlur(){this.setData({formFocused:false});},
  input(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value,error:''});this.draftChanged();},
  score(e){this.setData({score:Number(e.detail.value)});this.draftChanged();},
  saveItem(){
    ui.run(this,()=>{
      if(!getApp().store)throw new Error('收藏暂时无法保存，请稍后重试。');
      const items=getApp().store.snapshot().items;
      let previous=items.find(i=>i.id===this.data.itemId);
      if(!this.data.itemId&&this.data.selectedVariant){
        // A publish started on another page may have just added the default item.
        previous=items.find(i=>i.modelId===this.model.id&&i.variantId===this.data.selectedVariant.id);
        if(previous&&(previous.note||previous.photos.length||previous.quantity!==1))throw new Error('收藏已在其他页面更新，请重新打开后编辑。');
      }
      const cleanup=(previous?previous.photos:[]).concat(this.pendingPhotos);
      const item=getApp().store.saveItem({id:previous?previous.id:this.data.itemId||undefined,modelId:this.model.id,variantId:previous?previous.variantId:(this.data.selectedVariant?this.data.selectedVariant.id:null),quantity:Number(this.data.quantity),note:this.data.note,photos:this.data.photos,coverPhoto:this.data.coverPhoto});
      photos.removeUnreferenced(cleanup,getApp().store.snapshot());
      this.pendingPhotos=[];
      this.setData({itemId:item.id});
      if((previous&&previous.coverPhoto||'')!==this.data.coverPhoto){
        const gallery=this.data.gallery.filter(image=>!image.localCover);
        this.showGallery(withLocalCover(gallery,item.coverPhoto));
      }
      this.savedItem=this.itemDraft();this.draftChanged();
      wx.showToast({title:'收藏已保存',icon:'success'});
    });
  },
  toggleWanted(){
    ui.run(this,()=>{
      if(!this.data.selectedVariant)throw new Error('这款暂时无法加入想收。');
      if(!getApp().store)throw new Error('想收清单暂时无法保存。');
      getApp().store.toggleWanted(this.data.selectedVariant.id);this.refreshLocalReview();
    });
  },
  async saveReview(){
    if(this.data.publishing||this.data.removing)return;
    try{
      this.setData({error:'',publishing:true});
      if(!getApp().store)throw new Error('评分暂时无法保存，请稍后重试。');
      if(!this.data.selectedVariant)throw new Error('这款缺少基础资料，暂时无法评分。');
      const text=this.data.reviewText.trim();
      if(!text)throw new Error('请写一句使用体验。');
      const store=getApp().store;
      const variantId=this.data.selectedVariant.id;
      const score=this.data.score;
      if(!this.publishedDraft || this.publishedDraft.score!==score || this.publishedDraft.text!==text){
        const accept=beginReviewWrite(this.model.id);
        const result=await getApp().publicReviews.save({modelId:this.model.id,score,text});
        accept();
        this.publishedDraft={score,text,accept};
        this.applyPublic(result);
      }else this.publishedDraft.accept();
      try {
        store.saveReview({modelId:this.model.id,variantId,score,text,published:true}, true);
      } catch (error) {
        throw new Error('评分已公开，本机记录保存失败。请重试保存。');
      }
      this.publishedDraft=null;
      if(this.unloaded)return;
      const owned=store.snapshot().items.find(item=>item.modelId===this.model.id&&item.variantId===variantId);
      this.savedScore=score;
      this.savedReviewText='';
      this.setData({itemId:this.data.itemId||(owned&&owned.id)||null,score,reviewText:''});
      this.refreshLocalReview();
      wx.showToast({title:'评分与体验已发布',icon:'success'});
    }catch(error){if(!this.unloaded)this.setData({error:error.message||'发布失败，请稍后重试。'});}
    finally{if(!this.unloaded)this.setData({publishing:false});}
  },
  removeReview(){
    if(!this.data.publicMine||this.data.publishing||this.data.removing)return;
    wx.showModal({title:'删除我的评价？',content:'删除这款的公开评价和本机公开评价副本，保留私人评分和收藏。',confirmText:'确认删除',confirmColor:'#ab2424',success:async result=>{
      if(!result.confirm||this.unloaded||this.data.publishing||this.data.removing||!this.data.publicMine)return;
      this.setData({removing:true,error:''});
      try{
        const accept=beginReviewWrite(this.model.id);
        const removed=await getApp().publicReviews.remove({modelId:this.model.id});
        accept();
        this.applyPublic(removed,true);
        this.publishedDraft=null;
        const store=getApp().store;
        try{store.removePublishedReviews(this.model.id);}
        catch(error){throw new Error('评价已不再公开，但本机公开评价副本清理失败。');}
        if(this.unloaded)return;
        this.refreshLocalReview();
        wx.showToast({title:'评价已删除',icon:'none'});
      }catch(error){if(!this.unloaded)this.setData({error:error.message||'评价删除失败，请稍后重试。'});}
      finally{if(!this.unloaded)this.setData({removing:false});}
    }});
  },
  async addPhoto(){
    if(this.data.photoBusy||!this.data.canWrite)return;
    if(this.data.photos.length>=6){this.setData({error:'每条收藏最多保存 6 张实物照片。'});return;}
    this.setData({photoBusy:true,error:''});
    try{
      const paths=await photos.chooseSavedPhotos(6-this.data.photos.length);
      if(this.unloaded){photos.removeUnreferenced(paths,ui.state());return;}
      this.pendingPhotos.push(...paths);this.setData({photos:this.data.photos.concat(paths)});this.draftChanged();
    }catch(error){if(!this.unloaded)this.setData({error:photos.photoError(error)});}
    finally{if(!this.unloaded)this.setData({photoBusy:false});}
  },
  toggleCover(e){
    const src=this.data.photos[Number(e.currentTarget.dataset.index)];
    if(!src)return;
    this.setData({coverPhoto:this.data.coverPhoto===src?'':src,error:''});
    this.draftChanged();
  },
  removePhoto(e){
    const remaining=this.data.photos.filter((p,i)=>i!==Number(e.currentTarget.dataset.index));
    this.setData({photos:remaining,coverPhoto:remaining.includes(this.data.coverPhoto)?this.data.coverPhoto:'',error:''});
    this.draftChanged();
  },
  preview(e){wx.previewImage({current:e.currentTarget.dataset.path,urls:this.data.photos});},
  selectImage(e){
    const index=Number(e.currentTarget.dataset.index);
    const activeImage=this.data.gallery[index];
    if(activeImage&&index!==this.data.activeImageIndex)this.setData({activeImageIndex:index,activeImage,cover:activeImage,imageLoading:true,coverPreviewReady:false});
  },
  showGallery(gallery,index=0){
    const activeImage=gallery[index]||null;
    // Keeping the same image on screen won't trigger another load event.
    if(activeImage&&this.data.activeImage&&activeImage.src===this.data.activeImage.src){
      this.setData({gallery,activeImageIndex:index});
      return;
    }
    this.setData({gallery,activeImageIndex:index,activeImage,cover:activeImage,imageLoading:!!activeImage,coverPreviewReady:false,galleryFailed:!activeImage&&this.originalGallery.length>0});
  },
  // The 320 rendition (already cached from the catalogue or thumbnail strip) stands in while the 640 one loads.
  coverPreviewLoaded(e){if(this.dropBlockedImages(e))return;if(this.data.activeImage&&e.currentTarget.dataset.src===this.data.activeImage.thumbSrc)this.setData({coverPreviewReady:true});},
  imageLoaded(e){if(this.dropBlockedImages(e))return;if(this.data.activeImage&&(!e.currentTarget.dataset.src||e.currentTarget.dataset.src===this.data.activeImage.src))this.setData({imageLoading:false});},
  // The host blocks all of its images alike, so drop them together instead of flashing through each one.
  dropBlockedImages(e){
    if(!isBlockedImage(e.currentTarget.dataset.src,e.detail))return false;
    this.originalGallery=this.originalGallery.filter(image=>!isFandomImage(image.src));
    const gallery=this.data.gallery.filter(image=>!isFandomImage(image.src));
    if(gallery.length===this.data.gallery.length)return true;
    const activeSrc=this.data.activeImage&&this.data.activeImage.src;
    const retained=gallery.findIndex(image=>image.src===activeSrc);
    this.showGallery(gallery,Math.max(0,retained));
    return true;
  },
  galleryError(e){
    const src=e.currentTarget.dataset.src||(this.data.gallery[Number(e.currentTarget.dataset.index)]||{}).src;
    if(!src||!this.data.gallery.some(image=>image.src===src))return;
    const gallery=this.data.gallery.filter(image=>image.src!==src);
    const activeSrc=this.data.activeImage&&this.data.activeImage.src;
    const retained=gallery.findIndex(image=>image.src===activeSrc);
    const nextIndex=retained>=0?retained:Math.min(this.data.activeImageIndex,gallery.length-1);
    this.showGallery(gallery,Math.max(0,nextIndex));
  },
  retryGallery(){this.showGallery(this.originalGallery.slice());},
  previewGallery(){if(this.data.activeImage)wx.previewImage({current:this.data.activeImage.src,urls:this.data.gallery.map(image=>image.src)});}
});
