import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import {
  SectionDetailPage,
  sectionDetailMeta,
  sectionDetailParams,
} from '@/components/places/sectionDetail'
import { SECTIONS } from '@/components/places/sections'
import { isLocale } from '@/i18n/config'

const section = { ...SECTIONS.education, categories: [...SECTIONS.education.categories] }

export const generateStaticParams = () => sectionDetailParams(section)

export async function generateMetadata({ params }: PageProps<'/[locale]/education/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params
  return isLocale(locale) ? sectionDetailMeta(section, slug, locale) : {}
}

export default async function EducationDetailPage({ params }: PageProps<'/[locale]/education/[slug]'>) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  return <SectionDetailPage section={section} slug={slug} locale={locale} />
}
