import { useState, useCallback } from 'react';
import annotationDB from '../utils/annotationDB';

/**
 * 标注管理 Hook
 * 管理EPUB文件的标注(高亮、下划线、笔记)
 */
export const useAnnotations = () => {
  const [annotations, setAnnotations] = useState([]);

  // 加载所有标注
  const loadAnnotations = useCallback(async () => {
    try {
      const allAnnotations = await annotationDB.getAllAnnotations();
      setAnnotations(allAnnotations);
      console.log('Loaded annotations:', allAnnotations.length);
      return allAnnotations;
    } catch (error) {
      console.error('Failed to load annotations:', error);
      return [];
    }
  }, []);

  // 加载指定文件的标注
  const loadAnnotationsByFile = useCallback(async (fileIdentifier) => {
    try {
      const fileAnnotations = await annotationDB.getAnnotationsByFile(fileIdentifier);
      return fileAnnotations;
    } catch (error) {
      console.error('Failed to load annotations for file:', error);
      return [];
    }
  }, []);

  // 保存/更新文件的标注
  const saveAnnotations = useCallback(async (newAnnotations, fileIdentifier) => {
    try {
      // 更新状态：移除该文件的旧标注，添加新标注
      setAnnotations(prevAnnotations => {
        // 过滤出其他文件的标注
        const otherFileAnnotations = prevAnnotations.filter(a => a.fileUrl !== fileIdentifier);

        // 新标注加上文件标识
        const newAnnotationsWithFile = newAnnotations.map(ann => ({
          ...ann,
          fileUrl: fileIdentifier
        }));

        return [...otherFileAnnotations, ...newAnnotationsWithFile];
      });

      // 保存到数据库
      const annotationsWithFile = newAnnotations.map(ann => ({
        ...ann,
        fileUrl: fileIdentifier
      }));

      // 删除该文件的旧标注（数据库中不存在的）
      const oldAnnotations = await annotationDB.getAnnotationsByFile(fileIdentifier);
      const newIds = new Set(newAnnotations.map(a => a.id));

      for (const oldAnn of oldAnnotations) {
        if (!newIds.has(oldAnn.id)) {
          await annotationDB.deleteAnnotation(oldAnn.id);
        }
      }

      // 保存新标注
      await annotationDB.saveAnnotations(annotationsWithFile);
      console.log('Annotations saved to database');

      return true;
    } catch (error) {
      console.error('Failed to save annotations:', error);
      return false;
    }
  }, []);

  // 删除单个标注
  const deleteAnnotation = useCallback(async (annotation) => {
    try {
      // 乐观更新
      setAnnotations(prevAnnotations =>
        prevAnnotations.filter(a => a.id !== annotation.id)
      );

      // 从数据库删除
      await annotationDB.deleteAnnotation(annotation.id);
      console.log('Annotation deleted from database:', annotation.id);

      return true;
    } catch (error) {
      console.error('Failed to delete annotation:', error);
      // 回滚
      setAnnotations(prevAnnotations => [...prevAnnotations, annotation]);
      return false;
    }
  }, []);

  // 删除文件的所有标注
  const deleteAnnotationsByFile = useCallback(async (fileIdentifier) => {
    try {
      // 备份当前标注（用于回滚）
      const fileAnnotations = annotations.filter(a => a.fileUrl === fileIdentifier);

      // 乐观更新
      setAnnotations(prevAnnotations =>
        prevAnnotations.filter(a => a.fileUrl !== fileIdentifier)
      );

      // 从数据库删除
      await annotationDB.deleteAnnotationsByFile(fileIdentifier);
      console.log('Deleted annotations for file:', fileIdentifier);

      return true;
    } catch (error) {
      console.error('Failed to delete annotations for file:', error);
      // 回滚
      const fileAnnotations = annotations.filter(a => a.fileUrl === fileIdentifier);
      setAnnotations(prevAnnotations => [...prevAnnotations, ...fileAnnotations]);
      return false;
    }
  }, [annotations]);

  // 根据文件获取标注
  const getAnnotationsByFile = useCallback((fileIdentifier) => {
    return annotations.filter(a => a.fileUrl === fileIdentifier);
  }, [annotations]);

  // 根据类型过滤标注
  const getAnnotationsByType = useCallback((type) => {
    return annotations.filter(a => a.type === type);
  }, [annotations]);

  // 获取带笔记的标注
  const getAnnotationsWithNotes = useCallback(() => {
    return annotations.filter(a => a.note && a.note.trim() !== '');
  }, [annotations]);

  return {
    annotations,
    loadAnnotations,
    loadAnnotationsByFile,
    saveAnnotations,
    deleteAnnotation,
    deleteAnnotationsByFile,
    getAnnotationsByFile,
    getAnnotationsByType,
    getAnnotationsWithNotes
  };
};
