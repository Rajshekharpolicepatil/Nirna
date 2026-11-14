import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import {
  SectionDetailPage,
  sectionDetailMeta,
  sectionDetailParams,
} from '@/components/places/sectionDetail'
import { SECTIONS } from '@/components/places/sections'
import { isLocale } from '@/i18n/config'

const section = { ...SECTIONS.healthcare, categories: [...SECTIONS.healthcare.categories] }

export const generateStaticParams = () => sectionDetailParams(section)

export async function generateMetadata({ params }: PageProps<'/[locale]/healthcare/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params
  return isLocale(locale) ? sectionDetailMeta(section, slug, locale) : {}
}

export default async function HealthcareDetailPage({ params }: PageProps<'/[locale]/healthcare/[slug]'>) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  return <SectionDetailPage section={section} slug={slug} locale={locale} />
}
