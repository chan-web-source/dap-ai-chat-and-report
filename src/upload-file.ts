import multer from 'multer'

export const iMulter = multer({
  dest: 'local/tmp_files'
})
export default iMulter
